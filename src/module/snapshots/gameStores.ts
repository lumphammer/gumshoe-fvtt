// Stores of the game's state, outside any one document, for components to
// read through `useSnapshot` (see `hookStores.ts`).

import * as constants from "../../constants";
import { runtimeConfig } from "../../runtime";
import {
  isRefreshGenuine,
  isRefreshMessage,
} from "../refreshes/RefreshMessageModel";
import { isPCActor } from "../actors/pc";
import type { Fighter } from "../fleeing/rules";
import { createHookCounter, createHookStore, onHook, once } from "./hookStores";

/** What's shown of an Item compendium */
export type ItemPackView = {
  /** its collection id ("package.pack") */
  id: string;
  label: string;
  packageType: string;
  packageName: string;
};

/**
 * The Item compendiums. Foundry re-renders the compendium sidebar whenever a
 * compendium is created, deleted, renamed or reconfigured.
 */
export const getItemPacksStore = once(() =>
  createHookStore(
    (): ItemPackView[] =>
      (game as foundry.Game).packs
        .filter((pack) => pack.metadata.type === "Item")
        .map((pack) => ({
          id: pack.collection,
          label: pack.metadata.label,
          packageType: pack.metadata.packageType,
          packageName: pack.metadata.packageName,
        })),
    [onHook("renderCompendiumDirectory")],
  ),
);

/** What's shown of an adventure in a compendium */
export type AdventureView = {
  id: string;
  /** its compendium's collection id ("package.pack") */
  pack: string;
  name: string;
  /** what its compendium came with: a module's title, or nothing */
  source: string | undefined;
  /** whether it's been imported into this world */
  imported: boolean;
};

/**
 * The adventures in every compendium (of active modules) this user can see, by
 * name.
 */
export const getAdventuresStore = once(() => {
  const isImports = (setting: Setting.Implementation) =>
    setting.key === "core.adventureImports";
  return createHookStore((): AdventureView[] => {
    const { packs, modules, settings } = game as foundry.Game;
    // by uuid
    const imports: object = settings.get("core", "adventureImports") ?? {};
    return packs
      .filter((pack) => pack.metadata.type === "Adventure" && pack.visible)
      .flatMap((pack) =>
        pack.index.map(({ _id, name, uuid }) => ({
          id: _id,
          pack: pack.collection,
          name: name ?? "",
          source: modules.get(pack.metadata.packageName)?.title,
          imported: Object.hasOwn(imports, uuid),
        })),
      )
      .sort((a, b) => a.name.localeCompare(b.name));
  }, [
    onHook("renderCompendiumDirectory"),
    onHook("createAdventure"),
    onHook("updateAdventure"),
    onHook("deleteAdventure"),
    onHook("createSetting", isImports),
    onHook("updateSetting", isImports),
  ]);
});

/** Whether there's an active GM, to make changes for players */
export const getHasActiveGMStore = once(() =>
  createHookStore(
    (): boolean => (game as foundry.Game).users?.activeGM != null,
    [onHook("userConnected"), onHook("updateUser")],
  ),
);

/**
 * The installed presets and themes. The registries keep their identity as
 * they're added to, so this copies them (their entries keep theirs).
 */
export const getRuntimeRegistriesStore = once(() =>
  createHookStore(
    () => ({
      presets: { ...runtimeConfig.presets },
      themes: { ...runtimeConfig.themes },
    }),
    [onHook(constants.runtimeConfigChanged), onHook(constants.themeHMR)],
  ),
);

/**
 * Goes up when compendiums are configured (e.g. locked or unlocked): an entry
 * in a compendium can only be edited while it's unlocked, and that's in a
 * setting, not the entry.
 */
export const getCompendiumConfigCounter = once(() => {
  const isConfig = (setting: Setting.Implementation) =>
    setting.key === "core.compendiumConfiguration";
  return createHookCounter([
    onHook("createSetting", isConfig),
    onHook("updateSetting", isConfig),
  ]);
});

/**
 * Goes up when a token's actor could have changed: tokens being created or
 * deleted, or one being given another actor, or linked or unlinked. (Not on
 * every token update: that's every move.)
 */
export const getTokenActorsCounter = once(() =>
  createHookCounter([
    onHook("createToken"),
    onHook("deleteToken"),
    onHook(
      "updateToken",
      (_token, changes) => "actorId" in changes || "actorLink" in changes,
    ),
  ]),
);

/**
 * When each actor (by uuid) last refreshed abilities in a safe haven, as a
 * timestamp, going by the chat log: not counting any that were taken back
 */
export const getHavenTimesStore = once(() =>
  createHookStore((): Record<string, number> => {
    const times: Record<string, number> = {};
    for (const message of (game as foundry.Game).messages ?? []) {
      if (!isRefreshMessage(message)) continue;
      const { kind, status, actorUuid } = message.system;
      if (kind === "haven" && status === "done" && isRefreshGenuine(message)) {
        times[actorUuid] = Math.max(
          times[actorUuid] ?? 0,
          message.timestamp ?? 0,
        );
      }
    }
    return times;
  }, [
    onHook("createChatMessage", isRefreshMessage),
    onHook("updateChatMessage", isRefreshMessage),
    onHook("deleteChatMessage", isRefreshMessage),
    // whoever wrote them may have come to own the character, or stopped
    onHook("updateActor", (_actor, changes) => "ownership" in changes),
  ]),
);

/** A token this user has targeted */
export type UserTargetView = {
  uuid: string;
  name: string;
  /** an unlinked token's actor is its own */
  actorUuid: string | null;
};

/**
 * The tokens this user has targeted, in the order they targeted them (as
 * attacks use them): changes when they target or untarget one, when one is
 * renamed or deleted, or when a new scene clears them.
 */
export const getUserTargetsStore = once(() =>
  createHookStore(
    (): UserTargetView[] =>
      Array.from((game as foundry.Game).user?.targets ?? []).map((token) => ({
        uuid: token.document.uuid ?? "",
        name: token.document.name ?? "",
        actorUuid: token.document.actor?.uuid ?? null,
      })),
    [
      onHook("targetToken"),
      onHook("updateToken"),
      onHook("deleteToken"),
      onHook("canvasReady"),
    ],
  ),
);

/**
 * Everyone in the fight that's on show, for counting someone's foes: changes
 * when anyone joins it, leaves it or is defeated, or their side changes. Only
 * those this user knows about, so the count doesn't give an ambush away.
 */
export const getFightersStore = once(() =>
  createHookStore(
    (): Fighter[] =>
      ((game as foundry.Game).combat?.combatants.contents ?? [])
        .filter(
          ({ isOwner, hidden, token }) => isOwner || !(hidden || token?.hidden),
        )
        .map((combatant) => ({
          actorUuid: combatant.actor?.uuid ?? null,
          disposition: combatant.token?.disposition ?? 0,
          isPC: isPCActor(combatant.actor),
          isDefeated: combatant.isDefeated,
        })),
    [
      onHook("createCombat"),
      onHook("updateCombat"),
      onHook("deleteCombat"),
      onHook("createCombatant"),
      onHook("updateCombatant"),
      onHook("deleteCombatant"),
      // (someone can be defeated by their status, too)
      onHook("createActiveEffect"),
      onHook("deleteActiveEffect"),
      onHook(
        "updateToken",
        (_token, changes) => "disposition" in changes || "hidden" in changes,
      ),
      onHook("canvasReady"),
    ],
  ),
);

/**
 * Goes up when anyone could have joined or left a fight, or another one is on
 * show: which fight an actor's in depends on all of them.
 */
export const getCombatsCounter = once(() =>
  createHookCounter([
    onHook("createCombat"),
    onHook("updateCombat"),
    onHook("deleteCombat"),
    onHook("createCombatant"),
    onHook("updateCombatant"),
    onHook("deleteCombatant"),
    // (their token can be given another actor)
    onHook("deleteToken"),
    onHook(
      "updateToken",
      (_token, changes) => "actorId" in changes || "actorLink" in changes,
    ),
    onHook("canvasReady"),
  ]),
);

/**
 * Whether this user is a GM: changes when their role does (which Foundry
 * applies without a reload).
 */
export const getIsGMStore = once(() =>
  createHookStore(
    (): boolean => (game as foundry.Game).user?.isGM ?? false,
    [onHook("updateUser", (user) => user.isSelf)],
  ),
);
