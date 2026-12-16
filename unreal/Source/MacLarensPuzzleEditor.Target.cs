using UnrealBuildTool;

public class MacLarensPuzzleEditorTarget : TargetRules
{
	public MacLarensPuzzleEditorTarget(TargetInfo Target) : base(Target)
	{
		Type = TargetType.Editor;
		DefaultBuildSettings = BuildSettingsVersion.Latest;
		IncludeOrderVersion = EngineIncludeOrderVersion.Latest;
		ExtraModuleNames.Add("MacLarensPuzzle");
	}
}
