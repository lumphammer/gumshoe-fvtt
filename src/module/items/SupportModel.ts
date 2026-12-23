import { BooleanField, StringField, TypeDataModel } from "../../fvtt-exports";

/**
 * What Pillars of Sanity and Sources of Stability have in common: something
 * which supports a character's mind, until it's lost
 */
export const createSupportSchema = () => ({
  /** gone, but remembered: crossed out */
  isLost: new BooleanField({
    nullable: false,
    required: true,
    initial: false,
  }),
  notes: new StringField({ nullable: false, required: true, initial: "" }),
});

export type SupportSchema = ReturnType<typeof createSupportSchema>;

export abstract class SupportModel<
  TSchema extends SupportSchema,
  TParent extends Item.Implementation,
> extends TypeDataModel<TSchema, TParent> {
  setIsLost = async (isLost: boolean): Promise<void> => {
    await this.parent.update({ system: { isLost } });
  };

  setNotes = async (notes: string): Promise<void> => {
    await this.parent.update({ system: { notes } });
  };
}
