#pragma once

#include "CoreMinimal.h"
#include "Subsystems/GameInstanceSubsystem.h"
#include "MLPTypes.h"
#include "MLPGameData.generated.h"

/**
 * Carga los JSON de juego (Content/Data, copiados de /design-data con sync-data.ps1)
 * al arrancar el juego. Accesible desde Blueprint: Get Game Instance Subsystem → MLP Game Data.
 */
UCLASS()
class MACLARENSPUZZLE_API UMLPGameData : public UGameInstanceSubsystem
{
	GENERATED_BODY()

public:
	virtual void Initialize(FSubsystemCollectionBase& Collection) override;

	/** Vuelve a leer los JSON (útil al iterar el balance con el editor abierto). */
	UFUNCTION(BlueprintCallable, Category = "MLP|Data")
	bool Reload();

	UFUNCTION(BlueprintPure, Category = "MLP|Data")
	bool IsLoaded() const { return bLoaded; }

	UFUNCTION(BlueprintPure, Category = "MLP|Data")
	TArray<FMLPLevel> GetLevels() const { return Levels; }

	UFUNCTION(BlueprintPure, Category = "MLP|Data")
	bool GetTactic(const FString& Id, FMLPTactic& Out) const;

	UFUNCTION(BlueprintPure, Category = "MLP|Data")
	bool GetNpc(const FString& Id, FMLPNpc& Out) const;

	UFUNCTION(BlueprintPure, Category = "MLP|Data")
	bool GetTrait(const FString& Id, FMLPTrait& Out) const;

	UFUNCTION(BlueprintPure, Category = "MLP|Data")
	bool GetCrew(const FString& Id, FMLPLook& Out) const;

	UFUNCTION(BlueprintPure, Category = "MLP|Data")
	TArray<FString> GetCrewIds() const;

	// Acceso directo desde C++
	TMap<FString, FMLPTactic> Tactics;
	TArray<FString> TacticOrder;
	TMap<FString, FMLPTrait> Traits;
	TMap<FString, FMLPNpc> Npcs;
	TArray<FMLPLevel> Levels;
	TMap<FString, FMLPLook> Crew;

private:
	bool bLoaded = false;
	FString DataDir() const;
};
