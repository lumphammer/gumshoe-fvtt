import type { SourceData } from "../../fvtt-exports";
import {
  BooleanField,
  NumberField,
  StringField,
  TypeDataModel,
} from "../../fvtt-exports";
import { InvestigatorItem } from "./InvestigatorItem";

const createTextField = () =>
  new StringField({ nullable: false, required: true, initial: "" });

export const disorderSchema = {
  /** gone, but it may come back: crossed out */
  isCured: new BooleanField({
    nullable: false,
    required: true,
    initial: false,
  }),
  /** what sets it off */
  trigger: createTextField(),
  /** what happens when it does, and they can't resist it */
  episode: createTextField(),
  /** makes it harder, or easier, to resist */
  difficultyModifier: new NumberField({
    nullable: false,
    required: true,
    integer: true,
    initial: 0,
  }),
  notes: createTextField(),
};

/**
 * Lasting harm from losing too much Stability, by whatever name: Shell Shock
 * (Trail of Cthulhu 2e, PG p. 112), PTSD (Night's Black Agents, p. 84), a
 * disorder (Fall of DELTA GREEN, p. 123). See `module/disorders`.
 */
export class DisorderModel extends TypeDataModel<
  typeof disorderSchema,
  DisorderItem
> {
  static defineSchema(): typeof disorderSchema {
    return disorderSchema;
  }

  setIsCured = async (isCured: boolean): Promise<void> => {
    await this.parent.update({ system: { isCured } });
  };

  setTrigger = async (trigger: string): Promise<void> => {
    await this.parent.update({ system: { trigger } });
  };

  setEpisode = async (episode: string): Promise<void> => {
    await this.parent.update({ system: { episode } });
  };

  setDifficultyModifier = async (difficultyModifier: number): Promise<void> => {
    await this.parent.update({ system: { difficultyModifier } });
  };

  setNotes = async (notes: string): Promise<void> => {
    await this.parent.update({ system: { notes } });
  };
}

export type DisorderItem = InvestigatorItem<"disorder">;

export function isDisorderItem(x: unknown): x is DisorderItem {
  return x instanceof InvestigatorItem && x.type === "disorder";
}

export type DisorderSystemData = SourceData<typeof disorderSchema>;
