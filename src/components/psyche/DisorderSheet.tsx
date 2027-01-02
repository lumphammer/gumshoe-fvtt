import { memo } from "react";

import { getTranslated } from "../../functions/getTranslated";
import { useItemSelector } from "../../hooks/useItemSnapshot";
import { useSettings } from "../../hooks/useSettings";
import { useItemSheetContext } from "../../hooks/useSheetContexts";
import { useSystemMethods } from "../../hooks/useSystemMethods";
import { isPCActor } from "../../module/actors/pc";
import { isDisorderItem } from "../../module/items/disorder";
import { areDisordersOn } from "../../module/stability/settings";
import { css } from "../../styled-system/css";
import { absoluteCover } from "../absoluteCover";
import { BondConfig } from "../bonds/BondConfig";
import { AsyncNumberInput } from "../inputs/AsyncNumberInput";
import { AsyncTextArea } from "../inputs/AsyncTextArea";
import { GridField } from "../inputs/GridField";
import { GridFieldStacked } from "../inputs/GridFieldStacked";
import { InputGrid } from "../inputs/InputGrid";
import { RichTextEditor } from "../inputs/RichTextEditor";
import { Toggle } from "../inputs/Toggle";
import { ModeSelect } from "../ItemSheetFramework/ModeSelect";
import { ItemSheetFramework } from "../ItemSheetFramework/SheetFramework";
import { ItemSheetMode } from "../ItemSheetFramework/types";
import { ResistButton } from "./ResistButton";

const textAreaClass = css({ height: "4em", resize: "vertical" });

/** A disorder's sheet. Memoised (it has no props). */
export const DisorderSheet = memo(function DisorderSheet() {
  const { item } = useItemSheetContext();
  if (!isDisorderItem(item)) {
    throw new Error("Item is not a disorder");
  }
  const system = useItemSelector(item, (snapshot) => snapshot.system);
  const {
    setDifficultyModifier,
    setEpisode,
    setIsCured,
    setNotes,
    setTrigger,
  } = useSystemMethods(item);
  const canTest =
    useSettings((s) => areDisordersOn(s)) &&
    isPCActor(item.actor) &&
    !system.isCured;

  return (
    <ItemSheetFramework>
      <ModeSelect mode={ItemSheetMode.Main}>
        <InputGrid
          className={css({ ...absoluteCover })}
          // the fields, then notes fill the rest
          style={{
            gridTemplateRows: `repeat(${canTest ? 5 : 4}, auto) minmax(8em, 1fr)`,
            overflow: "auto",
          }}
        >
          <GridField label="What sets it off">
            <AsyncTextArea
              className={textAreaClass}
              value={system.trigger}
              onChange={setTrigger}
            />
          </GridField>
          <GridField label="What happens if its not resisted">
            <AsyncTextArea
              className={textAreaClass}
              value={system.episode}
              onChange={setEpisode}
            />
          </GridField>
          <GridField label="Difficulty modifier">
            <AsyncNumberInput
              integer
              value={system.difficultyModifier}
              onChange={setDifficultyModifier}
            />
          </GridField>
          <GridField label={`${getTranslated("Cured")}?`} noTranslate>
            <Toggle checked={system.isCured} onChange={setIsCured} />
          </GridField>
          {canTest && (
            <GridFieldStacked>
              <ResistButton disorder={item} />
            </GridFieldStacked>
          )}
          <div className={css({ position: "relative", gridColumn: "1/-1" })}>
            <RichTextEditor
              html={system.notes}
              onSave={setNotes}
              name="notes"
            />
          </div>
        </InputGrid>
      </ModeSelect>
      <ModeSelect mode={ItemSheetMode.Config}>
        <BondConfig item={item} />
      </ModeSelect>
    </ItemSheetFramework>
  );
});

DisorderSheet.displayName = "DisorderSheet";
