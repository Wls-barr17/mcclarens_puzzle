// Estructuras que reflejan los JSON de /design-data (mismos nombres de campo,
// FJsonObjectConverter los empareja sin distinguir mayúsculas).
#pragma once

#include "CoreMinimal.h"
#include "MLPTypes.generated.h"

USTRUCT(BlueprintType)
struct FMLPTactic
{
	GENERATED_BODY()

	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Id;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Name;
	/** any | ted | barney | marshall | lily | robin */
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Owner;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) int32 Cost = 0;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) TArray<FString> Tags;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) int32 Interest = 0;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) int32 Suspicion = 0;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) int32 Patience = 0;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) int32 Legendary = 0;
	/** buffNext | doubleNext | introduce | reveal | vacío */
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Effect;
	/** Nombre del clip de animación (idle, talk, suitUp...) */
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Anim;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Desc;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) TArray<FString> Lines;
};

USTRUCT(BlueprintType)
struct FMLPTraitMod
{
	GENERATED_BODY()
	UPROPERTY(EditAnywhere, BlueprintReadOnly) float Mult = 1.f;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) int32 Susp = 0;
};

USTRUCT(BlueprintType)
struct FMLPTrait
{
	GENERATED_BODY()
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Name;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Desc;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString RevealText;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) TMap<FString, FMLPTraitMod> Mods;
};

USTRUCT(BlueprintType)
struct FMLPNpcLines
{
	GENERATED_BODY()
	UPROPERTY(EditAnywhere, BlueprintReadOnly) TArray<FString> Intro;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) TArray<FString> Great;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) TArray<FString> Good;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) TArray<FString> Meh;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) TArray<FString> Bad;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Win;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Lose;
};

USTRUCT(BlueprintType)
struct FMLPNpc
{
	GENERATED_BODY()
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Name;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Role;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Bio;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) TArray<FString> Traits;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) TArray<FString> Hidden;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) float Toughness = 1.f;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) int32 StartInterest = 0;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) int32 Patience = 6;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) int32 Decay = 3;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FMLPNpcLines Lines;
};

USTRUCT(BlueprintType)
struct FMLPBet
{
	GENERATED_BODY()
	/** useCard | noTag | maxTurns | maxSuspicion */
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Type;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Card;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Tag;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) int32 N = 0;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Text;
};

USTRUCT(BlueprintType)
struct FMLPTeam
{
	GENERATED_BODY()
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Lead;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Wingman;
};

USTRUCT(BlueprintType)
struct FMLPLevel
{
	GENERATED_BODY()
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Id;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Title;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Npc;
	/** bar | counter: elige los marcadores spot_<spot>_* del escenario */
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Spot;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) TArray<FString> Crew;
	/** Si Lead está vacío, el jugador elige el equipo. */
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FMLPTeam FixedTeam;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Objective;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Narration;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FMLPBet Bet;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) bool Tutorial = false;
};

USTRUCT(BlueprintType)
struct FMLPLook
{
	GENERATED_BODY()
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Name;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Full;
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Role;
	/** Color de interfaz en hexadecimal (#rrggbb) */
	UPROPERTY(EditAnywhere, BlueprintReadOnly) FString Color;
};

// --- Ficheros completos ---------------------------------------------------

USTRUCT()
struct FMLPTacticsFile
{
	GENERATED_BODY()
	UPROPERTY() TArray<FMLPTactic> Tactics;
};

USTRUCT()
struct FMLPNpcsFile
{
	GENERATED_BODY()
	UPROPERTY() TMap<FString, FMLPTrait> Traits;
	UPROPERTY() TMap<FString, FMLPNpc> Npcs;
};

USTRUCT()
struct FMLPLevelsFile
{
	GENERATED_BODY()
	UPROPERTY() TArray<FMLPLevel> Levels;
};

USTRUCT()
struct FMLPCharactersFile
{
	GENERATED_BODY()
	UPROPERTY() TMap<FString, FMLPLook> Crew;
};

// --- Estado de una conversación ----------------------------------------------

UENUM(BlueprintType)
enum class EMLPStatus : uint8 { Playing, Won, Lost };

UENUM(BlueprintType)
enum class EMLPBucket : uint8 { Great, Good, Meh, Bad };

USTRUCT(BlueprintType)
struct FMLPPreview
{
	GENERATED_BODY()
	UPROPERTY(BlueprintReadOnly) int32 Interest = 0;
	UPROPERTY(BlueprintReadOnly) int32 Suspicion = 0;
	UPROPERTY(BlueprintReadOnly) TArray<FString> Triggered;
};

USTRUCT(BlueprintType)
struct FMLPPlayResult
{
	GENERATED_BODY()
	UPROPERTY(BlueprintReadOnly) FString TacticId;
	/** Quién dice la frase (id de personaje del grupo) */
	UPROPERTY(BlueprintReadOnly) FString Speaker;
	/** Frase ya elegida y con {other} sustituido */
	UPROPERTY(BlueprintReadOnly) FString Line;
	UPROPERTY(BlueprintReadOnly) int32 InterestDelta = 0;
	UPROPERTY(BlueprintReadOnly) int32 SuspicionDelta = 0;
	UPROPERTY(BlueprintReadOnly) int32 LegendaryDelta = 0;
	UPROPERTY(BlueprintReadOnly) TArray<FString> Revealed;
	UPROPERTY(BlueprintReadOnly) EMLPBucket Bucket = EMLPBucket::Meh;
	/** Respuesta del NPC (vacía para Suit Up / Wait for it) */
	UPROPERTY(BlueprintReadOnly) FString NpcLine;
};
