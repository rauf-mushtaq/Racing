#include "SunsetCitySubsystem.h"
#include "SunsetCityDirector.h"
#include "SunsetCityGraphics.h"
#include "Engine/World.h"
#include "HAL/IConsoleManager.h"

static TAutoConsoleVariable<int32> CVarScEnable(TEXT("sc.Enable"), 1, TEXT("Sunset City's game on top of City Sample: 1 = on (the default), 0 = off (plain City Sample)."));
static TAutoConsoleVariable<int32> CVarScAnyMap(TEXT("sc.AnyMap"), 0, TEXT("1 = start Sunset City's game on any map, not only City Sample's cities."));

bool USunsetCitySubsystem::ShouldCreateSubsystem(UObject* Outer) const
{
	if (!Super::ShouldCreateSubsystem(Outer)) return false;
	const UWorld* World = Cast<UWorld>(Outer);
	return World && (World->WorldType == EWorldType::Game || World->WorldType == EWorldType::PIE);
}

void USunsetCitySubsystem::OnWorldBeginPlay(UWorld& InWorld)
{
	Super::OnWorldBeginPlay(InWorld);
	if (CVarScEnable.GetValueOnGameThread() == 0) return;
	const FString Map = InWorld.GetMapName();
	if (!Map.Contains(TEXT("City_LVL")) && CVarScAnyMap.GetValueOnGameThread() == 0)
	{
		UE_LOG(LogTemp, Log, TEXT("Sunset City: map %s is not one of City Sample's cities, so the game is not started (sc.AnyMap 1 starts it anyway)."), *Map);
		return;
	}
	UE_LOG(LogTemp, Log, TEXT("Sunset City: starting on %s."), *Map);
	FSunsetCityGraphics::ApplySavedPreset(&InWorld);
	FSunsetCityGraphics::SpawnLook(&InWorld);
	FActorSpawnParameters Params;
	Params.SpawnCollisionHandlingOverride = ESpawnActorCollisionHandlingMethod::AlwaysSpawn;
	InWorld.SpawnActor<ASunsetCityDirector>(FVector::ZeroVector, FRotator::ZeroRotator, Params);
}
