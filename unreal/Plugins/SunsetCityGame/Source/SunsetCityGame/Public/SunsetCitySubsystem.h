// Starts Sunset City's game when one of City Sample's cities is played (Small_City_LVL or Big_City_LVL): it sets the graphics preset and puts a
// director in the world, which runs the wanted level, the police, the pistol, hold-ups and the HUD. Nothing in City Sample itself is changed.
#pragma once

#include "CoreMinimal.h"
#include "Subsystems/WorldSubsystem.h"
#include "SunsetCitySubsystem.generated.h"

UCLASS()
class SUNSETCITYGAME_API USunsetCitySubsystem : public UWorldSubsystem
{
	GENERATED_BODY()

public:
	virtual bool ShouldCreateSubsystem(UObject* Outer) const override;
	virtual void OnWorldBeginPlay(UWorld& InWorld) override;
};
