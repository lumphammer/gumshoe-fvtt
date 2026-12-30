import * as constants from "../../constants";
import { buildAbilityCardContent } from "../../functions/buildAbilityCardContent";
import { getTranslated } from "../../functions/getTranslated";
import type { SourceData } from "../../fvtt-exports";
import {
  ArrayField,
  BooleanField,
  NumberField,
  StringField,
  TypeDataModel,
} from "../../fvtt-exports";
import { refundSpends, takeDraws } from "../abilityTests/refundSpends";
import { getPoolDraws } from "../dedicatedPools/rules";
import { confirmSpendInState } from "./confirmSpendInState";
import { InvestigatorItem } from "./InvestigatorItem";

const points = () =>
  new NumberField({
    nullable: false,
    required: true,
    integer: true,
    min: 0,
    initial: 1,
  });

/**
 * A dedicated pool (Trail of Cthulhu 2e, PG p. 81): points for some abilities,
 * on some subject, which never refresh. See `dedicatedPools/rules.ts`.
 */
export const dedicatedPoolSchema = {
  /** how many points it started with */
  rating: points(),
  pool: points(),
  /** the names of the abilities it works for */
  abilities: new ArrayField(
    new StringField({ nullable: false, required: true, initial: "" }),
    { nullable: false, required: true, initial: () => [] },
  ),
  /** or it works for any Investigative ability (and any it names) */
  anyInvestigative: new BooleanField({
    nullable: false,
    required: true,
    initial: false,
  }),
  notes: new StringField({ nullable: false, required: true, initial: "" }),
};

export class DedicatedPoolModel extends TypeDataModel<
  typeof dedicatedPoolSchema,
  DedicatedPoolItem
> {
  static defineSchema(): typeof dedicatedPoolSchema {
    return dedicatedPoolSchema;
  }

  /** Say how many points it starts with, which it then has */
  setRatingAndRefreshPool = async (rating: number): Promise<void> => {
    const points = Math.max(0, rating);
    await this.parent.update({ system: { rating: points, pool: points } });
  };

  setPool = async (pool: number): Promise<void> => {
    await this.parent.update({ system: { pool: Math.max(0, pool) } });
  };

  addAbility = async (): Promise<void> => {
    await this.parent.update({
      system: { abilities: [...this.abilities, ""] },
    });
  };

  setAbility = async (index: number, name: string): Promise<void> => {
    await this.parent.update({
      system: {
        abilities: this.abilities.map((old, i) => (i === index ? name : old)),
      },
    });
  };

  removeAbility = async (index: number): Promise<void> => {
    await this.parent.update({
      system: { abilities: this.abilities.filter((_, i) => i !== index) },
    });
  };

  setAnyInvestigative = async (anyInvestigative: boolean): Promise<void> => {
    await this.parent.update({ system: { anyInvestigative } });
  };

  setNotes = async (notes: string): Promise<void> => {
    await this.parent.update({ system: { notes } });
  };

  /**
   * Spend points on their own, for an ability the character doesn't have, say.
   * Resolves to whether it did.
   */
  spend = async (spend: number): Promise<boolean> => {
    const { actor, id, name, img } = this.parent;
    if (actor === null || spend <= 0) return false;
    if (!(await confirmSpendInState(actor, name ?? ""))) return false;
    const draws = getPoolDraws([{ id: id ?? "", name: name ?? "", spend }]);
    // checked as they're taken, in case they've been spent since
    if (await takeDraws(this.parent, draws)) {
      ui.notifications?.warn(
        getTranslated("NotEnoughPoolPoints", { PoolName: name ?? "" }),
      );
      return false;
    }
    let posted: ChatMessage | undefined;
    try {
      const roll = new Roll("@spend", { spend });
      await roll.evaluate();
      posted = await roll.toMessage({
        speaker: ChatMessage.getSpeaker({ actor: actor as Actor.Stored }),
        content: buildAbilityCardContent({
          [constants.htmlDataMode]: constants.htmlDataModePoolSpend,
          [constants.htmlDataName]: name,
          [constants.htmlDataImageUrl]: img,
        }),
      });
    } finally {
      // nothing to show for them
      if (!posted) {
        await refundSpends({ ability: this.parent, spend: 0, draws });
      }
    }
    return posted !== undefined;
  };
}

export type DedicatedPoolItem = InvestigatorItem<"dedicatedPool">;

export function isDedicatedPoolItem(x: unknown): x is DedicatedPoolItem {
  return x instanceof InvestigatorItem && x.type === "dedicatedPool";
}

export function assertDedicatedPoolItem(
  x: unknown,
): asserts x is DedicatedPoolItem {
  if (!isDedicatedPoolItem(x)) {
    throw new Error("Item is not a dedicated pool");
  }
}

export type DedicatedPoolSystemData = SourceData<typeof dedicatedPoolSchema>;
