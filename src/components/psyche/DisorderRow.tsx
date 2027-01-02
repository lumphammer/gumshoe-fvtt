import { memo } from "react";

import { getTranslated } from "../../functions/getTranslated";
import { useItemSelector } from "../../hooks/useItemSnapshot";
import { useSystemMethods } from "../../hooks/useSystemMethods";
import type { DisorderItem } from "../../module/items/disorder";
import { css } from "../../styled-system/css";
import { ItemRowButton } from "../inputs/ItemRowButton";
import { PsycheRow } from "./PsycheRow";
import { ResistButton } from "./ResistButton";

/**
 * One disorder on the Psyche tab, with what sets it off: crossed out if it's
 * cured, with buttons to resist it, and say it's cured (or back)
 */
export const DisorderRow = memo(function DisorderRow({
  disorder,
}: {
  /** The live item: the row reads it through a snapshot */
  disorder: DisorderItem;
}) {
  const row = useItemSelector(disorder, ({ name, img, system }) => ({
    name,
    img,
    isCured: system.isCured,
    trigger: system.trigger,
  }));
  const { setIsCured } = useSystemMethods(disorder);

  return (
    <PsycheRow
      item={disorder}
      view={row}
      isGone={row.isCured}
      goneLabel={getTranslated("NameCured", { Name: row.name })}
      testId="disorder-row"
      details={
        !row.isCured &&
        row.trigger.trim() !== "" && (
          <div
            data-testid="disorder-trigger"
            title={getTranslated("What sets it off")}
            className={css({
              fontSize: "0.9em",
              // under the name, not its icon
              marginInlineStart: "[2.1em]",
              opacity: 0.8,
              overflowWrap: "anywhere",
              whiteSpace: "pre-line",
            })}
          >
            {row.trigger}
          </div>
        )
      }
    >
      {/* empty for a cured one, to keep the column */}
      <div className={css({ alignSelf: "center" })}>
        {!row.isCured && <ResistButton disorder={disorder} compact />}
      </div>
      <ItemRowButton
        label={getTranslated(row.isCured ? "Its come back" : "Mark cured")}
        icon={row.isCured ? "fa-rotate-left" : "fa-heart-circle-check"}
        onClick={() => void setIsCured(!row.isCured)}
      />
    </PsycheRow>
  );
});

DisorderRow.displayName = "DisorderRow";
