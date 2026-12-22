import { occupationSlotIndex } from "../../constants";
import { padLength } from "../../functions/utilities";
import { useItemPacks } from "../../hooks/useItemPacks";
import { useIsEditable } from "../../hooks/useIsEditable";
import { useSystemMethods } from "../../hooks/useSystemMethods";
import type { PCActor } from "../../module/actors/pc";
import type {
  PersonalDetailItem,
  PersonalDetailSystemData,
} from "../../module/items/personalDetail";
import { absoluteCover } from "../absoluteCover";
import { DrivePanel } from "../characters/DriveButton";
import { GridField } from "../inputs/GridField";
import { InputGrid } from "../inputs/InputGrid";
import { RichTextEditor } from "../inputs/RichTextEditor";
import { Select } from "../inputs/Select";
import { css } from "../../styled-system/css";

type PersonalDetailMainProps = {
  /** only to write through */
  item: PersonalDetailItem;
  system: PersonalDetailSystemData;
  /** the personal details' names, from the settings */
  detailNames: readonly string[];
  occupationLabel: string;
  /** the item's name, which the card gives the Drive */
  name: string;
  /** the PC, if it's their Drive, to resist or obey it here */
  driveActor: PCActor | null;
};

export const PersonalDetailMain = ({
  item,
  system,
  detailNames,
  occupationLabel,
  name,
  driveActor,
}: PersonalDetailMainProps) => {
  const isEditable = useIsEditable();
  const showDrive = driveActor !== null && isEditable;
  const methods = useSystemMethods(item);
  const options = padLength(
    [...detailNames],
    system.slotIndex + 1,
    (index) => `Slot ${index + 1}`,
  );
  const compendiumPacks = useItemPacks();

  return (
    <InputGrid
      className={css({
        ...absoluteCover,
        gridTemplateRows: showDrive ? "auto auto auto 1fr" : "auto auto 1fr",
      })}
    >
      <GridField label="Slot">
        <Select
          value={system.slotIndex}
          className={css({
            width: "100%",
          })}
          onChange={(e) => {
            void methods.setSlotIndex(+e.currentTarget.value);
          }}
        >
          <option value={occupationSlotIndex}>{occupationLabel}</option>
          {options.map((option, i) => (
            <option key={option} value={i}>
              {option}
            </option>
          ))}
        </Select>
      </GridField>
      <GridField label="Compendium Pack">
        <Select
          value={system.compendiumPackId ?? ""}
          className={css({
            width: "100%",
          })}
          onChange={(e) => {
            const value =
              e.currentTarget.value === "~~~NULL~~~"
                ? null
                : e.currentTarget.value;
            void methods.setCompendiumPack(value);
          }}
        >
          <option value={"~~~NULL~~~"}>None</option>
          {compendiumPacks.map((pack) => (
            <option key={pack.id} value={pack.id}>
              {pack.label}
            </option>
          ))}
        </Select>
      </GridField>
      {showDrive && (
        <GridField label="ResistOrObey" noLabel>
          <DrivePanel actor={driveActor} driveName={name} />
        </GridField>
      )}
      <div
        className={css({
          flex: "[1]",
          position: "relative",
          gridColumn: "1/-1",
        })}
      >
        <RichTextEditor
          html={system.notes}
          onSave={methods.setNotes}
          name="notes"
        />
      </div>
    </InputGrid>
  );
};

PersonalDetailMain.displayName = "PersonalDetailMain";
