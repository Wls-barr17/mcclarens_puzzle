// Port a C++ de web/src/game/rules.ts. Si cambias una regla, cámbiala en los dos sitios
// (los tests de la web, npm test, sirven de referencia del comportamiento esperado).
#pragma once

#include "CoreMinimal.h"
#include "UObject/Object.h"
#include "MLPTypes.h"
#include "MLPConversation.generated.h"

class UMLPGameData;

DECLARE_DYNAMIC_MULTICAST_DELEGATE_OneParam(FMLPOnCardPlayed, const FMLPPlayResult&, Result);
DECLARE_DYNAMIC_MULTICAST_DELEGATE(FMLPOnStateChanged);
DECLARE_DYNAMIC_MULTICAST_DELEGATE_OneParam(FMLPOnEnded, bool, bWon);

/**
 * Una conversación (una noche). Créala con StartConversation desde Blueprint,
 * enlaza los eventos a tu UI y a las animaciones, y llama a PlayCard / EndTurn / PlayLegendary.
 */
UCLASS(BlueprintType)
class MACLARENSPUZZLE_API UMLPConversation : public UObject
{
	GENERATED_BODY()

public:
	static constexpr int32 HandSize = 4;
	static constexpr int32 MaxEnergy = 3;
	static constexpr int32 LegendaryMax = 100;

	UFUNCTION(BlueprintCallable, Category = "MLP|Conversation", meta = (WorldContext = "WorldContextObject"))
	static UMLPConversation* StartConversation(UObject* WorldContextObject, UMLPGameData* Data,
		const FString& LevelId, const FString& Lead, const FString& Wingman, int32 Seed = 0);

	// --- Acciones ---
	UFUNCTION(BlueprintCallable, Category = "MLP|Conversation") bool CanPlay(int32 HandIndex) const;
	UFUNCTION(BlueprintCallable, Category = "MLP|Conversation") FMLPPlayResult PlayCard(int32 HandIndex);
	UFUNCTION(BlueprintCallable, Category = "MLP|Conversation") void EndTurn();
	UFUNCTION(BlueprintCallable, Category = "MLP|Conversation") bool CanLegendary() const;
	UFUNCTION(BlueprintCallable, Category = "MLP|Conversation") void PlayLegendary();

	/** Lo que la carta mostraría (solo con rasgos ya descubiertos). */
	UFUNCTION(BlueprintPure, Category = "MLP|Conversation") FMLPPreview PreviewCard(int32 HandIndex) const;
	/** Nombre de la carta con {other} sustituido. */
	UFUNCTION(BlueprintPure, Category = "MLP|Conversation") FString CardDisplayName(int32 HandIndex) const;

	// --- Resultado ---
	UFUNCTION(BlueprintPure, Category = "MLP|Conversation") bool BetWon() const;
	UFUNCTION(BlueprintPure, Category = "MLP|Conversation") int32 Stars() const;
	UFUNCTION(BlueprintPure, Category = "MLP|Conversation") int32 Score() const;

	// --- Eventos ---
	UPROPERTY(BlueprintAssignable) FMLPOnCardPlayed OnCardPlayed;
	UPROPERTY(BlueprintAssignable) FMLPOnStateChanged OnStateChanged;
	UPROPERTY(BlueprintAssignable) FMLPOnEnded OnEnded;

	// --- Estado (solo lectura desde Blueprint) ---
	UPROPERTY(BlueprintReadOnly) FMLPLevel Level;
	UPROPERTY(BlueprintReadOnly) FString NpcId;
	UPROPERTY(BlueprintReadOnly) FString Lead;
	UPROPERTY(BlueprintReadOnly) FString Wingman;
	UPROPERTY(BlueprintReadOnly) int32 Interest = 0;
	UPROPERTY(BlueprintReadOnly) int32 Suspicion = 0;
	UPROPERTY(BlueprintReadOnly) int32 PeakSuspicion = 0;
	UPROPERTY(BlueprintReadOnly) int32 Patience = 0;
	UPROPERTY(BlueprintReadOnly) int32 Energy = MaxEnergy;
	UPROPERTY(BlueprintReadOnly) int32 Turn = 1;
	UPROPERTY(BlueprintReadOnly) int32 Legendary = 0;
	UPROPERTY(BlueprintReadOnly) float NextMult = 1.f;
	UPROPERTY(BlueprintReadOnly) bool bIntroduced = false;
	UPROPERTY(BlueprintReadOnly) TArray<FString> Revealed;
	UPROPERTY(BlueprintReadOnly) TArray<FString> Hidden;
	UPROPERTY(BlueprintReadOnly) TArray<FString> Hand;
	UPROPERTY(BlueprintReadOnly) TArray<FString> DrawPile;
	UPROPERTY(BlueprintReadOnly) TArray<FString> Discard;
	UPROPERTY(BlueprintReadOnly) TArray<FString> Played;
	UPROPERTY(BlueprintReadOnly) EMLPStatus Status = EMLPStatus::Playing;
	/** "suspicion" o "patience" si se pierde */
	UPROPERTY(BlueprintReadOnly) FString LoseReason;

private:
	UPROPERTY() TObjectPtr<UMLPGameData> Data;
	FRandomStream Rng;

	const FMLPTactic& TacticAt(int32 HandIndex) const;
	FMLPPreview ComputeEffect(const FMLPTactic& T, bool bPreview) const;
	FString SpeakerOf(const FMLPTactic& T) const;
	FString FillText(const FString& Text, const FMLPTactic& T) const;
	void Draw();
	void Shuffle(TArray<FString>& Arr);
	void RevealTrait(const FString& Id);
	void CheckEnd();
	static bool IsBuff(const FMLPTactic& T) { return T.Effect == TEXT("buffNext") || T.Effect == TEXT("doubleNext"); }
};
