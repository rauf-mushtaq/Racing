#include "SunsetCitySynth.h"

USunsetCitySynth::USunsetCitySynth(const FObjectInitializer& ObjectInitializer) : Super(ObjectInitializer)
{
	bAutoActivate = false;
}

void USunsetCitySynth::Setup(bool bIsSiren, bool b3D, float HeardUpTo)
{
	bSiren = bIsSiren;
	bAllowSpatialization = b3D;
	bOverrideAttenuation = b3D;
	if (b3D)
	{
		AttenuationOverrides.bAttenuate = true;
		AttenuationOverrides.bSpatialize = true;
		AttenuationOverrides.AttenuationShapeExtents = FVector(300.f, 0.f, 0.f);
		AttenuationOverrides.FalloffDistance = HeardUpTo;
	}
}

bool USunsetCitySynth::Init(int32& SampleRate)
{
	NumChannels = 1;
	Rate = SampleRate > 0 ? float(SampleRate) : 48000.f;
	CrackK = FMath::Exp(-1.f / (0.03f * Rate));     // the crack: 30 ms
	TailK = FMath::Exp(-1.f / (0.32f * Rate));      // the echo off the buildings: a third of a second
	ThumpK = FMath::Exp(-1.f / (0.07f * Rate));     // the low thump
	return true;
}

int32 USunsetCitySynth::OnGenerateAudio(float* OutAudio, int32 NumSamples)
{
	const float B = PendingBang.exchange(0.f);
	if (B > 0.f) { Crack = B; Tail = 0.45f * B; Thump = B; ThumpPhase = 0.f; }
	const float Want = (bSiren && SirenOn.load()) ? 1.f : 0.f;
	const float Dt = 1.f / Rate;
	for (int32 i = 0; i < NumSamples; ++i)
	{
		float S = 0.f;
		if (bSiren)
		{
			Level += (Want - Level) * 0.0004f;
			if (Level > 1e-4f)
			{
				T += Dt;
				// 8.8 s of wail (a slow rise and fall), then 4.4 s of yelp (fast rising sweeps), over and over
				const float C = FMath::Fmod(T, 13.2f);
				float F;
				if (C < 8.8f) { const float U = FMath::Fmod(C, 4.4f) / 4.4f; F = 620.f + 760.f * (0.5f - 0.5f * FMath::Cos(2.f * PI * U)); }
				else { const float U = FMath::Fmod(C - 8.8f, 0.3f) / 0.3f; F = 640.f + 740.f * FMath::Sqrt(U); }
				Phase += F * Dt;
				if (Phase > 1.f) Phase -= 1.f;
				const float W = 0.6f * FMath::Sin(2.f * PI * Phase) + 0.22f * FMath::Sin(4.f * PI * Phase) + 0.12f * FMath::Sin(6.f * PI * Phase);
				S += FMath::Clamp(W * 1.5f, -1.f, 1.f) * 0.3f * Level;            // (a horn speaker clips a little)
			}
		}
		if (Crack > 1e-4f || Tail > 1e-4f || Thump > 1e-4f)
		{
			Seed ^= Seed << 13; Seed ^= Seed >> 17; Seed ^= Seed << 5;
			const float N = float(Seed & 0xFFFF) / 32767.5f - 1.f;
			Lp1 += (N - Lp1) * 0.45f;
			Lp2 += (N - Lp2) * 0.06f;
			ThumpPhase += 68.f * Dt;
			S += (0.55f * N + 0.7f * Lp1) * Crack + 1.6f * Lp2 * Tail + 0.8f * FMath::Sin(2.f * PI * ThumpPhase) * Thump;
			Crack *= CrackK; Tail *= TailK; Thump *= ThumpK;
		}
		OutAudio[i] = FMath::Clamp(S, -1.f, 1.f);
	}
	return NumSamples;
}
