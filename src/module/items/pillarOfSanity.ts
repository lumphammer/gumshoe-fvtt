import type { SourceData } from "../../fvtt-exports";
import { InvestigatorItem } from "./InvestigatorItem";
import { createSupportSchema, SupportModel } from "./SupportModel";

export const pillarOfSanitySchema = createSupportSchema();

/**
 * A Pillar of Sanity: something the character believes in, which goes as
 * their Sanity does (Trail of Cthulhu 2e, PG pp. 110–111). See
 * `module/pillars`.
 */
export class PillarOfSanityModel extends SupportModel<
  typeof pillarOfSanitySchema,
  PillarOfSanityItem
> {
  static defineSchema(): typeof pillarOfSanitySchema {
    return pillarOfSanitySchema;
  }
}

export type PillarOfSanityItem = InvestigatorItem<"pillarOfSanity">;

export function isPillarOfSanityItem(x: unknown): x is PillarOfSanityItem {
  return x instanceof InvestigatorItem && x.type === "pillarOfSanity";
}

export type PillarOfSanitySystemData = SourceData<typeof pillarOfSanitySchema>;
