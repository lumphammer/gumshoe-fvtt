import { memo } from "react";

import { getTranslated } from "../../functions/getTranslated";
import { useItemSelector } from "../../hooks/useItemSnapshot";
import { useSystemMethods } from "../../hooks/useSystemMethods";
import type { PillarOfSanityItem } from "../../module/items/pillarOfSanity";
import { isPillarOfSanityItem } from "../../module/items/pillarOfSanity";
import type { SourceOfStabilityItem } from "../../module/items/sourceOfStability";
import { isSourceOfStabilityItem } from "../../module/items/sourceOfStability";
import { css } from "../../styled-system/css";
import { ItemRowButton } from "../inputs/ItemRowButton";
import { PsycheRow } from "./PsycheRow";
import { SourceTestButton } from "./SourceTestButton";

export type SupportItem = PillarOfSanityItem | SourceOfStabilityItem;

export const isSupportItem = (x: unknown): x is SupportItem =>
  isPillarOfSanityItem(x) || isSourceOfStabilityItem(x);

/**
 * One Pillar of Sanity or Source of Stability on the Psyche tab, crossed out
 * if it's been lost, with buttons to lose (or get back) and delete it,
 * and to regain Stability with a Source. The
 * rest of the row opens its sheet, and drags it.
 */
export const SupportRow = memo(function SupportRow({
  support,
  offersTest,
}: {
  /** The live item: the row reads it through a snapshot */
  support: SupportItem;
  /** whether the table has a column for tests with Sources */
  offersTest: boolean;
}) {
  const row = useItemSelector(support, ({ name, img, system }) => ({
    name,
    img,
    isLost: system.isLost,
  }));
  const { setIsLost } = useSystemMethods(support);

  return (
    <PsycheRow
      item={support}
      view={row}
      isGone={row.isLost}
      goneLabel={getTranslated("NameLost", { Name: row.name })}
      testId="support-row"
    >
      {offersTest && (
        // empty for a lost one, to keep the column
        <div className={css({ alignSelf: "center" })}>
          {!row.isLost && isSourceOfStabilityItem(support) && (
            <SourceTestButton source={support} compact />
          )}
        </div>
      )}
      <ItemRowButton
        label={getTranslated(row.isLost ? "Not lost after all" : "Mark lost")}
        icon={row.isLost ? "fa-rotate-left" : "fa-heart-crack"}
        onClick={() => void setIsLost(!row.isLost)}
      />
    </PsycheRow>
  );
});

SupportRow.displayName = "SupportRow";
