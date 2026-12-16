#include "MLPGameData.h"
#include "JsonObjectConverter.h"
#include "Misc/FileHelper.h"
#include "Misc/Paths.h"
#include "HAL/FileManager.h"

DEFINE_LOG_CATEGORY_STATIC(LogMLPData, Log, All);

namespace
{
	template <typename T>
	bool LoadJson(const FString& Path, T& Out)
	{
		FString Text;
		if (!FFileHelper::LoadFileToString(Text, *Path))
		{
			UE_LOG(LogMLPData, Error, TEXT("No se encontró %s"), *Path);
			return false;
		}
		if (!FJsonObjectConverter::JsonObjectStringToUStruct(Text, &Out, 0, 0))
		{
			UE_LOG(LogMLPData, Error, TEXT("JSON inválido: %s"), *Path);
			return false;
		}
		return true;
	}
}

void UMLPGameData::Initialize(FSubsystemCollectionBase& Collection)
{
	Super::Initialize(Collection);
	Reload();
}

FString UMLPGameData::DataDir() const
{
	// Primero Content/Data (lo que se empaqueta). En el editor, si falta,
	// lee directamente ../design-data para no tener que sincronizar a mano.
	const FString Packaged = FPaths::ProjectContentDir() / TEXT("Data");
	if (IFileManager::Get().FileExists(*(Packaged / TEXT("tactics.json"))))
	{
		return Packaged;
	}
	return FPaths::ConvertRelativePathToFull(FPaths::ProjectDir() / TEXT("../design-data"));
}

bool UMLPGameData::Reload()
{
	const FString Dir = DataDir();
	FMLPTacticsFile TacticsFile;
	FMLPNpcsFile NpcsFile;
	FMLPLevelsFile LevelsFile;
	FMLPCharactersFile CharactersFile;

	bLoaded = LoadJson(Dir / TEXT("tactics.json"), TacticsFile)
		&& LoadJson(Dir / TEXT("npcs.json"), NpcsFile)
		&& LoadJson(Dir / TEXT("levels.json"), LevelsFile)
		&& LoadJson(Dir / TEXT("characters.json"), CharactersFile);
	if (!bLoaded)
	{
		return false;
	}

	Tactics.Reset();
	TacticOrder.Reset();
	for (const FMLPTactic& T : TacticsFile.Tactics)
	{
		Tactics.Add(T.Id, T);
		TacticOrder.Add(T.Id);
	}
	Traits = NpcsFile.Traits;
	Npcs = NpcsFile.Npcs;
	Levels = LevelsFile.Levels;
	Crew = CharactersFile.Crew;

	UE_LOG(LogMLPData, Log, TEXT("Datos cargados de %s: %d tácticas, %d NPCs, %d noches"),
		*Dir, Tactics.Num(), Npcs.Num(), Levels.Num());
	return true;
}

bool UMLPGameData::GetTactic(const FString& Id, FMLPTactic& Out) const
{
	if (const FMLPTactic* T = Tactics.Find(Id)) { Out = *T; return true; }
	return false;
}

bool UMLPGameData::GetNpc(const FString& Id, FMLPNpc& Out) const
{
	if (const FMLPNpc* N = Npcs.Find(Id)) { Out = *N; return true; }
	return false;
}

bool UMLPGameData::GetTrait(const FString& Id, FMLPTrait& Out) const
{
	if (const FMLPTrait* T = Traits.Find(Id)) { Out = *T; return true; }
	return false;
}

bool UMLPGameData::GetCrew(const FString& Id, FMLPLook& Out) const
{
	if (const FMLPLook* L = Crew.Find(Id)) { Out = *L; return true; }
	return false;
}

TArray<FString> UMLPGameData::GetCrewIds() const
{
	TArray<FString> Ids;
	Crew.GetKeys(Ids);
	return Ids;
}
