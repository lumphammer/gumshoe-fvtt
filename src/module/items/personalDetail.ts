import type { SourceData } from "../../fvtt-exports";
import { maybeNotesObjectToString } from "../../functions/maybeNotesObjectToString";
import { migrateValue } from "../../functions/migrateValue";
import {
  BooleanField,
  NumberField,
  StringField,
  TypeDataModel,
} from "../../fvtt-exports";
import { InvestigatorItem } from "./InvestigatorItem";

export const personalDetailSchema = {
  // notes: NoteWithFormat;
  notes: new StringField({ nullable: false, required: true }),
  // slotIndex: number;
  slotIndex: new NumberField({ nullable: false, required: true, initial: 0 }),
  // compendiumPackId: string | null;
  compendiumPackId: new StringField({ nullable: true, required: true }),
  /**
   * gone, e.g. a Pillar of Sanity which crumbled (see `countedBy` in the
   * personal details settings): it stays on the sheet, crossed out
   */
  lost: new BooleanField({ nullable: false, required: true, initial: false }),
};

export class PersonalDetailModel extends TypeDataModel<
  typeof personalDetailSchema,
  PersonalDetailItem
> {
  static defineSchema(): typeof personalDetailSchema {
    return personalDetailSchema;
  }

  static migrateData(source) {
    migrateValue(source, "notes", maybeNotesObjectToString);
    return super.migrateData(source);
  }

  setNotes = async (newNotes: string): Promise<void> => {
    await this.parent.update({ system: { notes: newNotes } });
  };

  setSlotIndex = async (slotIndex: number): Promise<void> => {
    await this.parent.update({
      system: {
        slotIndex,
      },
    });
  };

  setLost = async (lost: boolean): Promise<void> => {
    await this.parent.update({ system: { lost } });
  };

  setCompendiumPack = async (id: string | null): Promise<void> => {
    await this.parent.update({
      system: {
        compendiumPackId: id,
      },
    });
  };
}

export type PersonalDetailItem = InvestigatorItem<"personalDetail">;

export function isPersonalDetailItem(x: unknown): x is PersonalDetailItem {
  return x instanceof InvestigatorItem && x.type === "personalDetail";
}

export function assertPersonalDetailItem(
  x: unknown,
): asserts x is PersonalDetailItem {
  if (!isPersonalDetailItem(x)) {
    throw new Error("Item is not a personalDetail");
  }
}

export type PersonalDetailSystemData = SourceData<typeof personalDetailSchema>;
