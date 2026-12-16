using UnrealBuildTool;

public class MacLarensPuzzleTarget : TargetRules
{
	public MacLarensPuzzleTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Game;
		DefaultBuildSettings = BuildSettingsVersion.Latest;
		IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
		ExtraModuleNames.Add("MacLarensPuzzle");
	}
}
