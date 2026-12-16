#include "MLPConversation.h"
#include "MLPGameData.h"

namespace
{
	constexpr int32 LegendaryInterest = 30;
	constexpr int32 LegendaryCalm = 20;
	constexpr float IntroMult = 1.2f;
	constexpr int32 SuspicionCooldown = 4;

	const FString& PickLine(const TArray<FString>& Lines, FRandomStream& Rng)
	{
		static const FString Empty;
		return Lines.Num() ? Lines[Rng.RandRange(0, Lines.Num() - 1)] : Empty;
	}
}

UMLPConversation* UMLPConversation::StartConversation(UObject* WorldContextObject, UMLPGameData* InData,
	const FString& LevelId, const FString& InLead, const FString& InWingman, int32 Seed)
{
	if (!InData || !InData->IsLoaded()) return nullptr;
	const FMLPLevel* Lvl = InData->Levels.FindByPredicate([&](const FMLPLevel& L) { return L.Id == LevelId; });
	const FMLPNpc* Npc = Lvl ? InData->Npcs.Find(Lvl->Npc) : nullptr;
	if (!Npc) return nullptr;

	UMLPConversation* C = NewObject<UMLPConversation>(WorldContextObject);
	C->Data = InData;
	C->Level = *Lvl;
	C->NpcId = Lvl->Npc;
	C->Lead = InLead;
	C->Wingman = InWingman;
	C->Interest = Npc->StartInterest;
	C->Patience = Npc->Patience;
	C->Revealed = Npc->Traits;
	C->Hidden = Npc->Hidden;
	C->Rng.Initialize(Seed != 0 ? Seed : FMath::Rand());

	for (const FString& Id : InData->TacticOrder)
	{
		const FString& Owner = InData->Tactics[Id].Owner;
		if (Owner == TEXT("any") || Owner == InLead || Owner == InWingman) C->DrawPile.Add(Id);
	}
	C->Shuffle(C->DrawPile);
	C->Draw();
	return C;
}

void UMLPConversation::Shuffle(TArray<FString>& Arr)
{
	for (int32 i = Arr.Num() - 1; i > 0; --i)
	{
		Arr.Swap(i, Rng.RandRange(0, i));
	}
}

void UMLPConversation::Draw()
{
	while (Hand.Num() < HandSize)
	{
		if (DrawPile.Num() == 0)
		{
			if (Discard.Num() == 0) break;
			DrawPile = MoveTemp(Discard);
			Discard.Reset();
			Shuffle(DrawPile);
		}
		Hand.Add(DrawPile.Pop());
	}
}

const FMLPTactic& UMLPConversation::TacticAt(int32 HandIndex) const
{
	return Data->Tactics[Hand[HandIndex]];
}

FString UMLPConversation::SpeakerOf(const FMLPTactic& T) const
{
	return T.Owner == TEXT("any") ? Lead : T.Owner;
}

FString UMLPConversation::FillText(const FString& Text, const FMLPTactic& T) const
{
	const FString Other = SpeakerOf(T) == Lead ? Wingman : Lead;
	const FMLPLook* Look = Data->Crew.Find(Other);
	return Text.Replace(TEXT("{other}"), Look ? *Look->Name : *Other);
}

FMLPPreview UMLPConversation::ComputeEffect(const FMLPTactic& T, bool bPreview) const
{
	FMLPPreview P;
	if (IsBuff(T))
	{
		P.Suspicion = T.Suspicion;
		return P;
	}
	TArray<FString> Traits = Revealed;
	if (!bPreview) Traits.Append(Hidden);

	float InterestMult = 1.f;
	int32 SuspAdd = 0;
	for (const FString& TraitId : Traits)
	{
		const FMLPTrait* Def = Data->Traits.Find(TraitId);
		if (!Def) continue;
		for (const FString& Tag : T.Tags)
		{
			if (const FMLPTraitMod* Mod = Def->Mods.Find(Tag))
			{
				InterestMult *= Mod->Mult;
				SuspAdd += Mod->Susp;
				P.Triggered.AddUnique(TraitId);
			}
		}
	}
	float Mult = NextMult * Data->Npcs[NpcId].Toughness;
	if (bIntroduced) Mult *= IntroMult;
	P.Interest = T.Interest > 0 ? FMath::RoundToInt(T.Interest * InterestMult * Mult) : T.Interest;
	P.Suspicion = T.Suspicion + SuspAdd - (bIntroduced ? 3 : 0);
	return P;
}

bool UMLPConversation::CanPlay(int32 HandIndex) const
{
	return Status == EMLPStatus::Playing && Hand.IsValidIndex(HandIndex) && TacticAt(HandIndex).Cost <= Energy;
}

FMLPPreview UMLPConversation::PreviewCard(int32 HandIndex) const
{
	return Hand.IsValidIndex(HandIndex) ? ComputeEffect(TacticAt(HandIndex), true) : FMLPPreview();
}

FString UMLPConversation::CardDisplayName(int32 HandIndex) const
{
	return Hand.IsValidIndex(HandIndex) ? FillText(TacticAt(HandIndex).Name, TacticAt(HandIndex)) : FString();
}

void UMLPConversation::RevealTrait(const FString& Id)
{
	Hidden.Remove(Id);
	Revealed.AddUnique(Id);
}

void UMLPConversation::CheckEnd()
{
	if (Interest >= 100) Status = EMLPStatus::Won;
	else if (Suspicion >= 100)
	{
		Status = EMLPStatus::Lost;
		LoseReason = TEXT("suspicion");
	}
}

FMLPPlayResult UMLPConversation::PlayCard(int32 HandIndex)
{
	FMLPPlayResult R;
	if (!CanPlay(HandIndex)) return R;

	const FMLPTactic T = TacticAt(HandIndex);
	const FMLPPreview Eff = ComputeEffect(T, false);
	Energy -= T.Cost;
	Hand.RemoveAt(HandIndex);
	Discard.Add(T.Id);
	Played.Add(T.Id);

	for (const FString& Tr : Eff.Triggered)
	{
		if (Hidden.Contains(Tr))
		{
			RevealTrait(Tr);
			R.Revealed.Add(Tr);
		}
	}

	if (T.Effect == TEXT("buffNext")) NextMult *= 1.5f;
	else if (T.Effect == TEXT("doubleNext")) NextMult *= 2.f;
	else NextMult = 1.f;
	if (T.Effect == TEXT("introduce")) bIntroduced = true;

	int32 Bonus = 0;
	if (T.Effect == TEXT("reveal"))
	{
		if (Hidden.Num())
		{
			const FString Next = Hidden[0];
			RevealTrait(Next);
			R.Revealed.Add(Next);
		}
		else Bonus = 5;
	}

	const int32 BeforeI = Interest, BeforeS = Suspicion;
	Interest = FMath::Clamp(Interest + Eff.Interest + Bonus, 0, 100);
	Suspicion = FMath::Clamp(Suspicion + Eff.Suspicion, 0, 100);
	PeakSuspicion = FMath::Max(PeakSuspicion, Suspicion);
	Patience += T.Patience;

	const int32 Gained = Eff.Interest + Bonus;
	R.LegendaryDelta = FMath::Min(LegendaryMax - Legendary, T.Legendary + FMath::Max(0, FMath::RoundToInt(Gained * 0.25f)));
	Legendary += R.LegendaryDelta;
	CheckEnd();

	R.TacticId = T.Id;
	R.Speaker = SpeakerOf(T);
	R.Line = FillText(PickLine(T.Lines, Rng), T);
	R.InterestDelta = Interest - BeforeI;
	R.SuspicionDelta = Suspicion - BeforeS;
	if (IsBuff(T)) R.Bucket = EMLPBucket::Meh;
	else if (Eff.Suspicion >= 15 && Gained < 20) R.Bucket = EMLPBucket::Bad;
	else if (Gained >= 20) R.Bucket = EMLPBucket::Great;
	else if (Gained >= 10) R.Bucket = EMLPBucket::Good;
	else R.Bucket = EMLPBucket::Meh;

	if (!IsBuff(T) && Status == EMLPStatus::Playing)
	{
		const FMLPNpcLines& L = Data->Npcs[NpcId].Lines;
		switch (R.Bucket)
		{
		case EMLPBucket::Great: R.NpcLine = PickLine(L.Great, Rng); break;
		case EMLPBucket::Good: R.NpcLine = PickLine(L.Good, Rng); break;
		case EMLPBucket::Bad: R.NpcLine = PickLine(L.Bad, Rng); break;
		default: R.NpcLine = PickLine(L.Meh, Rng); break;
		}
	}

	OnCardPlayed.Broadcast(R);
	OnStateChanged.Broadcast();
	if (Status != EMLPStatus::Playing) OnEnded.Broadcast(Status == EMLPStatus::Won);
	return R;
}

bool UMLPConversation::CanLegendary() const
{
	return Status == EMLPStatus::Playing && Legendary >= LegendaryMax;
}

void UMLPConversation::PlayLegendary()
{
	if (!CanLegendary()) return;
	Legendary = 0;
	Interest = FMath::Clamp(Interest + LegendaryInterest, 0, 100);
	Suspicion = FMath::Clamp(Suspicion - LegendaryCalm, 0, 100);
	CheckEnd();
	OnStateChanged.Broadcast();
	if (Status != EMLPStatus::Playing) OnEnded.Broadcast(Status == EMLPStatus::Won);
}

void UMLPConversation::EndTurn()
{
	if (Status != EMLPStatus::Playing) return;
	const FMLPNpc& Npc = Data->Npcs[NpcId];
	Patience -= 1;
	Interest = FMath::Max(0, Interest - Npc.Decay);
	Suspicion = FMath::Max(0, Suspicion - SuspicionCooldown);
	if (Patience <= 0)
	{
		Status = EMLPStatus::Lost;
		LoseReason = TEXT("patience");
	}
	else
	{
		Turn += 1;
		Energy = MaxEnergy;
		Discard.Append(Hand);
		Hand.Reset();
		Draw();
	}
	OnStateChanged.Broadcast();
	if (Status != EMLPStatus::Playing) OnEnded.Broadcast(false);
}

bool UMLPConversation::BetWon() const
{
	if (Status != EMLPStatus::Won) return false;
	const FMLPBet& B = Level.Bet;
	if (B.Type == TEXT("useCard")) return Played.Contains(B.Card);
	if (B.Type == TEXT("noTag"))
	{
		for (const FString& Id : Played)
		{
			if (Data->Tactics[Id].Tags.Contains(B.Tag)) return false;
		}
		return true;
	}
	if (B.Type == TEXT("maxTurns")) return Turn <= B.N;
	if (B.Type == TEXT("maxSuspicion")) return PeakSuspicion <= B.N;
	return false;
}

int32 UMLPConversation::Stars() const
{
	if (Status != EMLPStatus::Won) return 0;
	return 1 + (Patience >= 2 ? 1 : 0) + (Suspicion < 40 ? 1 : 0);
}

int32 UMLPConversation::Score() const
{
	if (Status != EMLPStatus::Won) return 0;
	return 100 + Patience * 25 + (100 - Suspicion) + (BetWon() ? 75 : 0);
}
