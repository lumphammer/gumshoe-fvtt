import { getFullAutoPoolRefreshes } from "../items/fullAutoPools";
import * as constants from "../../constants";
import { confirmADoodleDo } from "../../functions/confirmADoodleDo";
import {
  getTranslated,
  getTranslatedHtml,
} from "../../functions/getTranslated";
import { assertGame } from "../../functions/isGame";
import type { DataSchema } from "../../fvtt-exports";
import { TypeDataModel } from "../../fvtt-exports";
import type { MwInjuryStatus } from "../../types";
import type { EquipmentItem } from "../items/equipment";
import type { AbilityItem } from "../items/exports";
import type { GeneralAbilityItem } from "../items/generalAbility";
import type { InvestigativeAbilityItem } from "../items/investigativeAbility";
import type { WeaponItem } from "../items/weapon";
import {
  getCategorizedAbilitiesIn,
  getPushPoolIn,
  getPushPoolWarningKeysIn,
} from "./abilitiesDerived";
import { getDedicatedPoolsIn } from "./pcDerived";

function isAbilityItem(x: unknown): x is AbilityItem {
  return (
    x instanceof Item &&
    (x.type === "investigativeAbility" || x.type === "generalAbility")
  );
}

function isGeneralAbilityItem(x: unknown): x is GeneralAbilityItem {
  return x instanceof Item && x.type === "generalAbility";
}

function isEquipmentItem(x: Item.Stored): x is EquipmentItem & Item.Stored {
  return x instanceof Item && x.type === "equipment";
}

function isWeaponItem(x: unknown): x is WeaponItem {
  return x instanceof Item && x.type === "weapon";
}

export class ActiveCharacterModel<
  TSchema extends DataSchema,
  TActor extends Actor,
> extends TypeDataModel<TSchema, TActor> {
  getAbilities(): AbilityItem[] {
    return this.parent.items.filter((item) => isAbilityItem(item));
  }

  getGeneralAbilities(): GeneralAbilityItem[] {
    return this.getAbilities().filter(isGeneralAbilityItem);
  }

  getGeneralAbilityNames(): string[] {
    return this.getGeneralAbilities()
      .map((a) => a.name)
      .filter((n): n is string => n !== null);
  }

  getEquipment(): EquipmentItem[] {
    return this.parent.items.filter(isEquipmentItem);
  }

  getWeapons(): WeaponItem[] {
    return this.parent.items.filter((item) => isWeaponItem(item));
  }

  /** The weapon the character has ready, if it still exists */
  getReadyWeapon(): WeaponItem | undefined {
    const id = this.parent.system.readyWeaponId;
    return this.getWeapons().find((weapon) => weapon.id === id);
  }

  setImmuneToLethality = async (immuneToLethality: boolean): Promise<void> => {
    await this.parent.update({ system: { immuneToLethality } });
  };

  setIsHuman = async (isHuman: boolean): Promise<void> => {
    await this.parent.update({ system: { isHuman } });
  };

  /** Make a weapon the ready one, or `null` for none */
  setReadyWeapon = async (weapon: WeaponItem | null): Promise<void> => {
    await this.parent.update({
      system: { readyWeaponId: weapon?.id ?? "" },
    });
  };

  shouldBroadcastRefreshes(): boolean {
    assertGame(game);
    return !game.user.isGM;
  }

  broadcastUserMessage = async (
    text: string,
    extraData: Record<string, string> = {},
  ): Promise<void> => {
    assertGame(game);
    const chatData = {
      user: game.user.id,
      speaker: ChatMessage.getSpeaker({
        alias: game.user.name ?? "",
      }),
      // chat message content is HTML, and these are user-supplied names
      content: getTranslatedHtml(text, {
        ActorName: this.parent.name ?? "",
        UserName: game.user.name ?? "",
        ...extraData,
      }),
    };
    await ChatMessage.create(chatData, {});
  };

  /**
   * A full refresh. Dedicated pools are deleted, as they don't refresh, and
   * don't outlast the scenario.
   *
   * @param poolIds the ones to delete, if not all of them
   */
  refresh = async (
    poolIds: readonly string[] = this.getDedicatedPools().map(
      ({ id }) => id ?? "",
    ),
  ): Promise<void> => {
    const updates = Array.from(this.parent.items).flatMap((item) => {
      if (
        isAbilityItem(item) &&
        item.system.getRefreshTarget() !== item.system.pool &&
        !item.system.excludeFromGeneralRefresh
      ) {
        return [
          {
            _id: item.id,
            system: {
              pool: item.system.getRefreshTarget(),
            },
          },
        ];
      } else {
        return [];
      }
    });
    if (this.shouldBroadcastRefreshes()) {
      await this.broadcastUserMessage("RefreshedAllOfActorNamesAbilities");
    }
    await this.parent.updateEmbeddedDocuments("Item", [
      ...updates,
      ...getFullAutoPoolRefreshes(this.parent),
    ]);
    // (one may have gone since)
    const doomed = poolIds.filter((id) => this.parent.items.has(id));
    if (doomed.length > 0) {
      await this.parent.deleteEmbeddedDocuments("Item", doomed);
    }
    await this.afterFullRefresh();
  };

  /** Dedicated pools (Trail of Cthulhu 2e, PG p. 81), by name */
  getDedicatedPools(): Item[] {
    return getDedicatedPoolsIn(this.parent.items.contents);
  }

  createDedicatedPool = async (): Promise<void> => {
    await this.parent.createEmbeddedDocuments(
      "Item",
      [
        {
          type: constants.dedicatedPool,
          name: getTranslated("New dedicated pool"),
        },
      ],
      { renderSheet: true },
    );
  };

  /** Anything else a full refresh resets */
  protected async afterFullRefresh(): Promise<void> {
    // nothing, unless a subclass has more to reset
  }

  confirmRefresh = async (): Promise<void> => {
    const pools = this.getDedicatedPools();
    const yes = await confirmADoodleDo({
      message:
        pools.length > 0
          ? "RefreshAllAndDeletePools"
          : "Refresh all of (actor name)'s abilities?",
      confirmText: "Refresh",
      cancelText: "Cancel",
      confirmIconClass: "fa-sync",
      values: {
        ActorName: this.parent.name ?? "",
        PoolNames: new Intl.ListFormat(game.i18n?.lang).format(
          pools.map(({ name }) => name ?? ""),
        ),
      },
    });
    if (yes) {
      // only the ones it named
      await this.refresh(pools.map(({ id }) => id ?? ""));
    }
  };

  setPassingTurns = async (initiativePassingTurns: number) => {
    await this.parent.update({ system: { initiativePassingTurns } });
  };

  setInitiativeAbility = async (initiativeAbility: string) => {
    await this.parent.update({ system: { initiativeAbility } });
    const isInCombat = !!this.parent.token?.combatant;
    if (isInCombat) {
      await this.parent.rollInitiative({ rerollInitiative: true });
    }
  };

  getCategorizedAbilities(
    hideZeroRated: boolean,
    hidePushPool: boolean,
  ): {
    investigativeAbilities: { [category: string]: InvestigativeAbilityItem[] };
    generalAbilities: { [category: string]: GeneralAbilityItem[] };
  } {
    return getCategorizedAbilitiesIn(this.parent.items.contents, {
      hideZeroRated,
      hidePushPool,
    }) as unknown as {
      investigativeAbilities: Record<string, InvestigativeAbilityItem[]>;
      generalAbilities: Record<string, GeneralAbilityItem[]>;
    };
  }

  getPushPool(): GeneralAbilityItem | undefined {
    return getPushPoolIn(this.parent.items.contents);
  }

  getPushPoolWarnings(): string[] {
    return getPushPoolWarningKeysIn(this.parent.items.contents).map((key) =>
      getTranslated(key),
    );
  }

  // ###########################################################################
  // Moribund World stuff
  setMwInjuryStatus = async (mwInjuryStatus: MwInjuryStatus) => {
    await this.parent.update({ system: { mwInjuryStatus } });
  };
}
