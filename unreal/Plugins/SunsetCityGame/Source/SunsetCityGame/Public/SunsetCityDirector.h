// Sunset City's game, on top of City Sample: one of these is put in the world when a city is played (see SunsetCitySubsystem).
//
//   Money and a pistol. Left mouse (or the right trigger) fires, right mouse (left trigger) aims, R reloads. Only on foot.
//   Hold-ups: face a shop front or a cash machine (any street-level wall) and press E; stay close for seven seconds. Each place can be
//   held up once every few minutes.
//   A wanted level of one to five stars: gunfire that is heard, shooting at the police and hold-ups raise it. Police cars (City Sample's
//   own cars with a light bar, flashing red and blue lights and a siren) come for you, following the way you went. At one star they try to
//   arrest you (stay still next to one and you are busted); from two stars they shoot, but only when they can see you: never through a wall.
//   Get out of their sight long enough and they lose you.
//   F10 changes the graphics preset (Fast, Ultra, Cinematic); F1 shows the keys.
#pragma once

#include "CoreMinimal.h"
#include "GameFramework/Actor.h"
#include "SunsetCityDirector.generated.h"

class APawn;
class APlayerController;
class UChaosVehicleMovementComponent;
class UPointLightComponent;
class UStaticMeshComponent;
class UStaticMesh;
class UMaterialInterface;
class UMaterialInstanceDynamic;
class USunsetCitySynth;
class SSunsetCityHud;

USTRUCT()
struct FSunsetCop
{
	GENERATED_BODY()

	UPROPERTY() TObjectPtr<APawn> Car = nullptr;
	UPROPERTY() TObjectPtr<UChaosVehicleMovementComponent> Move = nullptr;
	UPROPERTY() TArray<TObjectPtr<UPointLightComponent>> Lights;            // red, blue
	UPROPERTY() TArray<TObjectPtr<UMaterialInstanceDynamic>> Lamps;         // the light bar's red and blue halves
	UPROPERTY() TObjectPtr<USunsetCitySynth> Siren = nullptr;
	UPROPERTY() TObjectPtr<USunsetCitySynth> Gun = nullptr;

	int32 Health = 8;
	int32 TrailIndex = -1;
	float StuckTime = 0.f, ReverseTime = 0.f, ReverseSteer = 0.f, ShotTimer = 1.5f, Idle = 0.f, Flash = 0.f;
	bool bWrecked = false, bSees = false;
};

USTRUCT()
struct FSunsetTracer
{
	GENERATED_BODY()

	UPROPERTY() TObjectPtr<UStaticMeshComponent> Mesh = nullptr;
	UPROPERTY() TObjectPtr<UPointLightComponent> Light = nullptr;
	FVector From = FVector::ZeroVector, To = FVector::ZeroVector;
	float Life = 0.f;
};

// What the HUD shows (filled in every frame).
struct FSunsetHudState
{
	int64 Money = 0;
	int32 Wanted = 0;
	bool bSeen = false;
	float Health = 100.f;
	int32 Ammo = 12;
	bool bReloading = false;
	bool bOnFoot = true;
	bool bAiming = false;
	float Progress = -1.f;          // a hold-up or an arrest under way (0..1), or -1
	FString ProgressText;
	FString Big, Small;
	float BigTime = 0.f, SmallTime = 0.f;
	float Hurt = 0.f;
	bool bHelp = false;
	FString Preset;
};

UCLASS(NotPlaceable, Transient)
class SUNSETCITYGAME_API ASunsetCityDirector : public AActor
{
	GENERATED_BODY()

public:
	ASunsetCityDirector();
	virtual void BeginPlay() override;
	virtual void EndPlay(const EEndPlayReason::Type Reason) override;
	virtual void Tick(float DeltaSeconds) override;

	void SetWanted(int32 Stars, const TCHAR* Why = nullptr);
	void AddMoney(int64 Amount);
	const FSunsetHudState& HudState() const { return Hud; }

private:
	// the player
	void ReadPlayer(APlayerController* PC);
	void UpdateTrail();
	void HandleKeys(APlayerController* PC, float Dt);
	void Fire(APlayerController* PC);
	void StartHoldUp(APlayerController* PC);
	void UpdateHoldUp(float Dt);
	void UpdateHealth(float Dt);
	void Hurt(float Amount);
	void Busted();
	void Wasted();
	void EndOfChase(const FString& Text, int64 Fine);

	// the police
	void FindPoliceCars();
	void UpdateWanted(float Dt);
	bool SpawnCop();
	bool PlaceForCop(FVector& OutLoc, FRotator& OutRot) const;
	void DressCop(FSunsetCop& Cop);
	void DriveCop(FSunsetCop& Cop, float Dt);
	void CopShoots(FSunsetCop& Cop);
	void WreckCop(FSunsetCop& Cop);
	void RemoveCop(int32 Index);
	FSunsetCop* CopOf(const AActor* Actor);

	// effects
	void Tracer(const FVector& From, const FVector& To, bool bPlayer);
	void UpdateEffects(float Dt);
	void Say(const FString& Big, const FString& Small = FString());
	void Note(const FString& Small);

	// looking
	bool GroundAt(const FVector& Near, FVector& Out) const;
	bool RoomForCar(const FVector& Ground, const FRotator& Facing) const;
	bool Clear(const FVector& A, const FVector& B, const AActor* Ignore1 = nullptr, const AActor* Ignore2 = nullptr) const;
	bool OnCamera(const FVector& At) const;

	UPROPERTY() TArray<FSunsetCop> Cops;
	UPROPERTY() TArray<FSunsetTracer> Tracers;
	UPROPERTY() TArray<TSubclassOf<APawn>> PoliceCarClasses;
	UPROPERTY() TObjectPtr<UStaticMesh> Cube = nullptr;
	UPROPERTY() TObjectPtr<UMaterialInterface> Glow = nullptr;          // unlit, emissive: the light bar
	UPROPERTY() TObjectPtr<UMaterialInterface> GlowAdd = nullptr;       // unlit, added on top: tracers
	UPROPERTY() TObjectPtr<USunsetCitySynth> PlayerGun = nullptr;
	UPROPERTY() TObjectPtr<APawn> PlayerPawn = nullptr;

	TSharedPtr<SSunsetCityHud> HudWidget;
	FSunsetHudState Hud;

	// the player, this frame
	FVector PlayerLoc = FVector::ZeroVector, PlayerEye = FVector::ZeroVector, PlayerVel = FVector::ZeroVector, PlayerGround = FVector::ZeroVector;
	bool bHaveGround = false;
	FVector CamLoc = FVector::ZeroVector;
	FRotator CamRot = FRotator::ZeroRotator;
	float CamFov = 90.f;
	bool bInCar = false, bOnFoot = true, bOtherPawn = false;

	// the way the player went (for police cars to follow: wherever the player went, a car can go)
	TArray<FVector> Trail;

	int32 Wanted = 0;
	int64 Money = 0;
	float Health = 100.f, SinceHurt = 100.f;
	int32 Ammo = 12;
	float Reload = 0.f, Cooldown = 0.f;
	bool bAiming = false;
	float DefaultFov = 0.f, Zoom = 0.f;
	int32 ShotsHeard = 0;
	float ShotsDecay = 0.f, CallDelay = -1.f;
	float Unseen = 0.f, SpawnTimer = 0.f, BustTime = 0.f, LastStarUp = -100.f;
	bool bAnySees = false, bNearArrest = false;
	float HoldUp = -1.f;
	FVector HoldUpAt = FVector::ZeroVector;
	TMap<FIntPoint, double> HeldUp;              // (a place, by its 40 m square: when it was last held up)
	float SearchRetry = 0.f;
	bool bSearched = false;
	float Reapplied = 0.f;
	float SlowMo = 0.f;
};
