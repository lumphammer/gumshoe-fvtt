import { memo } from "react";

import { useSettings } from "../../hooks/useSettings";
import { useSystemMethods } from "../../hooks/useSystemMethods";
import type { AbilitySnapshot } from "../../module/items/abilitySnapshots";
import { getSpecialitiesOf } from "../../module/items/abilitySnapshots";
import type { AbilityItem } from "../../module/items/exports";
import { GridField } from "../inputs/GridField";
import { GridFieldStacked } from "../inputs/GridFieldStacked";
import { InputGrid } from "../inputs/InputGrid";
import { RichTextEditor } from "../inputs/RichTextEditor";
import { Toggle } from "../inputs/Toggle";
import { SpecialityList } from "./SpecialityList";
import { css } from "../../styled-system/css";

interface AbilityMainBitsProps {
  /** Only to write through: read from `ability`. */
  item: AbilityItem;
  ability: AbilitySnapshot;
}

export const AbilityMainBits = memo(function AbilityMainBits({
  item,
  ability,
}: AbilityMainBitsProps) {
  const system = ability.system;
  const methods = useSystemMethods(item);
  const useBoost = useSettings((s) => s.useBoost);

  return (
    <InputGrid
      className={css({ flex: "[1]", rowGap: "0.3em" })}
      // the notes fill what the other rows leave
      style={{ gridTemplateRows: "[notes] 1fr" }}
    >
      <div
        className={css({
          flex: "[1]",
          position: "relative",
          gridColumn: "1/-1",
        })}
      >
        <RichTextEditor
          name="notes"
          html={system.notes}
          onSave={methods.setNotes}
          className={css({
            gridRow: "notes",
          })}
        />
      </div>
      {system.hasSpecialities && (
        <GridFieldStacked
          label={
            getSpecialitiesOf(system).length === 1
              ? "Speciality"
              : "Specialities"
          }
        >
          <div
            className={css({
              display: "flex",
              flexDirection: "row",
            })}
          >
            <SpecialityList ability={item} />
          </div>
        </GridFieldStacked>
      )}
      {useBoost && (
        <GridField label="Boost?">
          <Toggle checked={system.boost} onChange={methods.setBoost} />
        </GridField>
      )}
    </InputGrid>
  );
});
