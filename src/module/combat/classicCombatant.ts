import { assertGame } from "../../functions/isGame";
import { isNullOrEmptyString } from "../../functions/utilities";
import { BooleanField, NumberField, TypeDataModel } from "../../fvtt-exports";
import { settings } from "../../settings/settings";
import {
  assertActiveCharacterActor,
  isActiveCharacterActor,
} from "../actors/types";
import type { GeneralAbilityItem } from "../items/generalAbility";
import { isGeneralAbilityItem } from "../items/generalAbility";
import type { InvestigatorItem } from "../items/InvestigatorItem";
import type { ClassicInitiative } from "./initiative";
import { initiativeFromAbility } from "./initiative";
import { InvestigatorCombatant } from "./InvestigatorCombatant";

function getGumshoeInitiative(
  actor: Actor.Implementation | undefined | null | string,
): ClassicInitiative {
  const poolFirst = settings.usePoolForInitiative.get();
  if (!isActiveCharacterActor(actor)) {
    return initiativeFromAbility(undefined, poolFirst);
  }
  // get the ability name, and if not set, use the first one on the system
  // config (we had a bug where some chars were getting created without an
  // init ability name)
  const abilityName =
    actor.system.initiativeAbility ||
    [...settings.combatAbilities.get()].sort()[0] ||
    "";
  // and if it was null, set it on the actor now.
  if (actor && isNullOrEmptyString(actor.system.initiativeAbility)) {
    void actor.update({ system: { initiativeAbility: abilityName } });
  }
  const ability = actor.items.find(
    (item: InvestigatorItem): item is GeneralAbilityItem =>
      isGeneralAbilityItem(item) && item.name === abilityName,
  );
  return initiativeFromAbility(
    isGeneralAbilityItem(ability) ? ability : undefined,
    poolFirst,
  );
}

export const classicCombatantSchema = {
  initiative: new NumberField({
    nullable: false,
    required: true,
    initial: 0,
  }),
  // from the initiative ability: see ./initiative.ts
  goesFirst: new BooleanField({
    nullable: false,
    required: true,
    initial: false,
  }),
  tieBreak: new NumberField({
    nullable: false,
    required: true,
    initial: 0,
  }),
};

export class ClassicCombatantModel extends TypeDataModel<
  typeof classicCombatantSchema,
  InvestigatorCombatant<"classic">
> {
  static defineSchema(): typeof classicCombatantSchema {
    return classicCombatantSchema;
  }

  override _preCreate(
    ...[data, options, user]: Parameters<
      TypeDataModel<
        typeof classicCombatantSchema,
        InvestigatorCombatant<"classic">
      >["_preCreate"]
    >
  ) {
    assertGame(game);

    // the token's actor if there is one (so unlinked tokens use their own
    // abilities), as resetInitiative does
    if (data.initiative === undefined) {
      this.updateSource(getGumshoeInitiative(this.parent.actor));
    }
    return super._preCreate(data, options, user);
  }

  override async _preUpdate(
    ...[changes, options, user]: Parameters<
      TypeDataModel<
        typeof classicCombatantSchema,
        ClassicCombatant
      >["_preUpdate"]
    >
  ) {
    return super._preUpdate(changes, options, user);
  }

  override _onUpdate(
    ...[changed, options, userId]: Parameters<
      TypeDataModel<
        typeof classicCombatantSchema,
        ClassicCombatant
      >["_onUpdate"]
    >
  ) {
    return super._onUpdate(changed, options, userId);
  }

  async resetInitiative(): Promise<void> {
    assertGame(game);
    const actor = this.parent.actor;
    assertActiveCharacterActor(actor);
    await this.parent.update({
      system: getGumshoeInitiative(actor),
    });
  }
}

export type ClassicCombatant = InvestigatorCombatant<"classic">;

export function isClassicCombatant(x: unknown): x is ClassicCombatant {
  return x instanceof InvestigatorCombatant && x.type === "classic";
}

export function assertClassicCombatant(
  x: unknown,
): asserts x is ClassicCombatant {
  if (!isClassicCombatant(x)) {
    throw new Error("Expected combatant to be a ClassicCombatant");
  }
}
