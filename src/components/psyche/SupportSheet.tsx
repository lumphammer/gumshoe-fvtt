import { memo } from "react";

import { getTranslated } from "../../functions/getTranslated";
import { useItemSelector } from "../../hooks/useItemSnapshot";
import { useItemSheetContext } from "../../hooks/useSheetContexts";
import { useSystemMethods } from "../../hooks/useSystemMethods";
import { isSourceOfStabilityItem } from "../../module/items/sourceOfStability";
import { css } from "../../styled-system/css";
import { absoluteCover } from "../absoluteCover";
import { BondConfig } from "../bonds/BondConfig";
import { GridField } from "../inputs/GridField";
import { InputGrid } from "../inputs/InputGrid";
import { RichTextEditor } from "../inputs/RichTextEditor";
import { Toggle } from "../inputs/Toggle";
import { ModeSelect } from "../ItemSheetFramework/ModeSelect";
import { ItemSheetFramework } from "../ItemSheetFramework/SheetFramework";
import { ItemSheetMode } from "../ItemSheetFramework/types";
import { LinkedActor } from "../LinkedActor";
import { isSupportItem } from "./SupportRow";

/**
 * A Pillar of Sanity's sheet, or a Source of Stability's, which can be linked
 * to an actor too. Memoised (it has no props).
 */
export const SupportSheet = memo(function SupportSheet() {
  const { item } = useItemSheetContext();
  if (!isSupportItem(item)) {
    throw new Error("Item is not a Pillar of Sanity or Source of Stability");
  }
  const { isLost, notes, actorUuid } = useItemSelector(item, ({ system }) => ({
    isLost: system.isLost,
    notes: system.notes,
    actorUuid: "actorUuid" in system ? (system.actorUuid ?? null) : null,
  }));
  const { setIsLost, setNotes } = useSystemMethods(item);
  const source = isSourceOfStabilityItem(item) ? item : null;

  return (
    <ItemSheetFramework>
      <ModeSelect mode={ItemSheetMode.Main}>
        <InputGrid
          className={css({ ...absoluteCover })}
          // the fields, then notes fill the rest
          style={{ gridTemplateRows: `repeat(${source ? 2 : 1}, auto) 1fr` }}
        >
          {source && (
            <GridField label="Actor">
              <LinkedActor item={source} actorUuid={actorUuid} />
            </GridField>
          )}
          {/* "Lost" shares its translation; the "?" goes outside it */}
          <GridField label={`${getTranslated("Lost")}?`} noTranslate>
            <Toggle checked={isLost} onChange={setIsLost} />
          </GridField>
          <div className={css({ position: "relative", gridColumn: "1/-1" })}>
            <RichTextEditor html={notes} onSave={setNotes} name="notes" />
          </div>
        </InputGrid>
      </ModeSelect>
      <ModeSelect mode={ItemSheetMode.Config}>
        <BondConfig item={item} />
      </ModeSelect>
    </ItemSheetFramework>
  );
});

SupportSheet.displayName = "SupportSheet";
