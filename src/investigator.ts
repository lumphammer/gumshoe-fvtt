import "./panda.css";
import "./themes/catalogue/palette.css";
import "./themes/catalogue/elements.css";
import "./themes/catalogue/states.css";
import "./themes/catalogue/elementStates.generated.css";
import "./components/componentDefaults.css";
import "./settingsBadge.css";
import "./investigator.less";
import "./configuration";

import { runtimeConfigChanged, systemId } from "./constants";
import { assertGame } from "./functions/isGame";
import { systemLogger } from "./functions/utilities";
import { handleMwItemType } from "./startup/disableMwItemType";
import { injectGlobalHelper } from "./startup/injectGlobalHelper";
import { installAbilityCardChatWrangler } from "./startup/installAbilityCardChatWrangler";
import { hideDecorativeIcons } from "./startup/hideDecorativeIcons";
import { installEditAttackHandler } from "./startup/installEditAttackHandler";
import { installAbilityTestRequestHandler } from "./startup/installAbilityTestRequestHandler";
import { installChatLogScrollKeeper } from "./startup/installChatLogScrollKeeper";
import { installAbilityCategoryHookHandler } from "./startup/installAbilityCategoryHookHandler";
import { installActorCombatAbilityHandler } from "./startup/installActorCombatAbilityHandler";
import { installActorImageHookHandler } from "./startup/installActorImageHookHandler";
import { installCardCategoryHookHandler } from "./startup/installCardCategoryHookHandler";
import { installDropActorSheetDataHandler } from "./startup/installDropActorSheetDataHandler";
import { installPartyMemberPruner } from "./startup/installPartyMemberPruner";
import { installDSNFix } from "./startup/installDSNFix";
import { installEquipmentAddedNotifier } from "./startup/installEquipmentAddedNotifier";
import { installEquipmentCategoryHookHandler } from "./startup/installEquipmentCategoryHookHandler";
import { installItemCombatAbilityHandler } from "./startup/installItemCombatAbilityHandler";
import { installItemImageHookHandler } from "./startup/installItemImageHookHandler";
import { installKeepTokenImageInSyncWithActor } from "./startup/installKeepTokenImageInSyncWithActor";
import { installNewCharacterDefaultOccupationHookHandler } from "./startup/installNewCharacterDefaultOccupationHookHandler";
import { installNewCharacterPacksHookHandler } from "./startup/installNewCharacterPacksHookHandler";
import { installNextTurnHandler } from "./startup/installNextTurnHandler";
import { installPersonalDetailHookHandler } from "./startup/installPersonalDetailHookHandler";
import { installRenderSettingsHandler } from "./startup/installRenderSettingsHandler";
import { installResourceUpdateHookHandler } from "./startup/installResourceUpdateHookHandler";
import { installShowThemeFarmHack } from "./startup/installShowThemeFarmHack";
import { installSocketActionHandler } from "./startup/installSocketActionHandler";
import { installTurnPassingHandler } from "./startup/installTurnPassingHandler";
import { installStabilityStatusHandler } from "./startup/installStabilityStatusHandler";
import { installConsciousnessHandler } from "./startup/installConsciousnessHandler";
import { installExhaustionHandler } from "./startup/installExhaustionHandler";
import { installSettingsBadge } from "./startup/installSettingsBadge";
import { installNewWorldMessageHandler } from "./startup/newWorldMessage";
import { installSceneDarknessField } from "./startup/installSceneDarknessField";
import { installChallengeHandler } from "./startup/installChallengeHandler";
import { installContestHandler } from "./startup/installContestHandler";
import { installGroupTestHandler } from "./startup/installGroupTestHandler";
import { installHealingHandler } from "./startup/installHealingHandler";
import { installHitThresholdHandler } from "./startup/installHitThresholdHandler";
import { installSanityCapHandler } from "./startup/installSanityCapHandler";
import { installPillarLossHandler } from "./startup/installPillarLossHandler";
import { installWoundStatusHandler } from "./startup/installWoundStatusHandler";
import { loadCustomThemes } from "./startup/loadCustomThemes";
import { migrateWorldIfNeeded } from "./startup/migrateWorldIfNeeded";
import { getTrailOfCthulhuKeysAsked } from "./startup/getTrailOfCthulhuKeysAsked";
import { recordPresetBaseline } from "./startup/recordPresetBaseline";
import { registerBabele } from "./startup/registerBabele";
import { registerDevModeDebugFlag } from "./startup/registerDevModeDebugFlag";
import { registerSettingsMenu } from "./startup/registerSettingsMenu";
import { registerUsageStats, runUsageStats } from "./startup/installUsageStats";

injectGlobalHelper();

// Initialize system
Hooks.once("init", function () {
  systemLogger.log(`Initializing ${systemId} system`);
  registerSettingsMenu();
  registerBabele();
  registerUsageStats();
});

// Setup system
Hooks.once("setup", function () {
  installShowThemeFarmHack();
});

Hooks.once("ready", async () => {
  // first, because it depends on which settings the world has stored
  await recordPresetBaseline(getTrailOfCthulhuKeysAsked());
  // (a module may not have installed it yet)
  Hooks.on(runtimeConfigChanged, () => {
    void recordPresetBaseline(getTrailOfCthulhuKeysAsked());
  });
  await migrateWorldIfNeeded();
  // this can wait for the GM to answer, so don't hold up the rest of startup
  void runUsageStats();
  await installDSNFix();

  assertGame(game);
  for (const combat of game.combats?.values() ?? []) {
    combat.setupTurns();
  }
});

hideDecorativeIcons();
installAbilityCategoryHookHandler();
installItemImageHookHandler();
installRenderSettingsHandler();
installSettingsBadge();
installNewWorldMessageHandler();
installDropActorSheetDataHandler();
installPartyMemberPruner();
registerDevModeDebugFlag();
installActorImageHookHandler();
installAbilityCardChatWrangler();
installChatLogScrollKeeper();
loadCustomThemes();
handleMwItemType();
installTurnPassingHandler();
installEditAttackHandler();
installAbilityTestRequestHandler();
installSocketActionHandler();
installEquipmentCategoryHookHandler();
installPersonalDetailHookHandler();
installResourceUpdateHookHandler();
installNewCharacterPacksHookHandler();
installKeepTokenImageInSyncWithActor();
installNewCharacterDefaultOccupationHookHandler();
installEquipmentAddedNotifier();
installCardCategoryHookHandler();
installItemCombatAbilityHandler();
installActorCombatAbilityHandler();
installNextTurnHandler();
installWoundStatusHandler();
installStabilityStatusHandler();
installConsciousnessHandler();
installExhaustionHandler();
installGroupTestHandler();
installChallengeHandler();
installContestHandler();
installHealingHandler();
installSceneDarknessField();
installHitThresholdHandler();
installSanityCapHandler();
installPillarLossHandler();

/**
 * Recursively get all layer names from a CSSRule and its children.
 */
function getLayerNamesFromRule(rule: CSSRule): string[] {
  if (rule instanceof CSSLayerStatementRule) {
    return Array.from(rule.nameList);
  }
  if (rule instanceof CSSGroupingRule) {
    const childRules = Array.from(rule.cssRules).flatMap((r) =>
      getLayerNamesFromRule(r),
    );
    if (rule instanceof CSSLayerBlockRule) {
      childRules.unshift(rule.name);
    }
    return childRules;
  }
  return [];
}

/**
 * The Forge does something with origins maybe? that makes their stylesheet
 * unreadable from code
 */
function safelyGetCSSRules(cssStyleSheet: CSSStyleSheet) {
  try {
    return Array.from(cssStyleSheet.cssRules);
  } catch {
    return [];
  }
}

/**
 * Get all layer names from all stylesheets in the document, in reverse order of
 * declaration (last declared is first).
 */
function getAllLayerNamesInDocument(): string[] {
  const layerNames = Array.from(document.styleSheets)
    .flatMap((sheet) => safelyGetCSSRules(sheet))
    .flatMap(getLayerNamesFromRule);
  const setOfLayerNames = new Set(layerNames);
  const reversed = Array.from(setOfLayerNames.values()).toReversed();
  return reversed;
}

/**
 * Given a list of layer names in reverse declaration order, sort them so that
 * child layers are under parent layers (reflecting how CSS layers work).
 */
function sortLayersIntoEffectivePriorityOrder(layerNames: string[]): string[] {
  const singles = layerNames.filter((name) => !name.includes("."));
  const multis = layerNames.filter((name) => name.includes("."));
  const result = singles
    .flatMap((name): string[] => {
      const kids = multis.filter((m) => m.startsWith(name));
      const kidsTrimmed = kids.map((k) => k.slice(name.length + 1));
      const kidsSorted = sortLayersIntoEffectivePriorityOrder(kidsTrimmed);
      const kidsWithPrefix = kidsSorted.map((k) => `${name}.${k}`);
      return [name, ...kidsWithPrefix];
    })
    .map((name: string) => {
      // indent by two spaces per dot in the name (which == nesting level)
      const dotCount = name.split(".").length - 1;
      const padding = " ".repeat(dotCount * 2);
      return `${padding}${name}`;
    });
  return result;
}

Hooks.once("ready", () => {
  const names = sortLayersIntoEffectivePriorityOrder(
    getAllLayerNamesInDocument(),
  );

  systemLogger.log(
    "All CSS Cascade Layers currently in document (highest priority first):\n" +
      "======================================================================\n" +
      "%s",
    names.join("\n"),
  );
});
