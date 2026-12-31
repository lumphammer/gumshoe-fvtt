import { memo, useCallback } from "react";

import { useActorSnapshot } from "../../hooks/useActorSnapshot";
import { useSettings } from "../../hooks/useSettings";
import { useSystemMethods } from "../../hooks/useSystemMethods";
import * as c from "../../constants";
import { isActiveCharacterActor } from "../../module/actors/types";
import type { AbilitySnapshot } from "../../module/items/abilitySnapshots";
import { getSpecialitiesOf } from "../../module/items/abilitySnapshots";
import type { AbilityItem } from "../../module/items/exports";
import { ToolbarButton } from "../inputs/Button";
import { GridField } from "../inputs/GridField";
import { GridFieldStacked } from "../inputs/GridFieldStacked";
import { InputGrid } from "../inputs/InputGrid";
import { RichTextEditor } from "../inputs/RichTextEditor";
import { Toggle } from "../inputs/Toggle";
import { Translate } from "../Translate";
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
  const settings = useSettings((s) => ({
    combatAbilities: s.combatAbilities,
    useBoost: s.useBoost,
  }));
  const itemActor = item.actor;
  const initiativeAbility = useActorSnapshot(itemActor, (actor) =>
    actor?.type === c.pc || actor?.type === c.npc
      ? actor.system.initiativeAbility
      : undefined,
  );

  // only a character's ability can be their initiative ability
  const isCombatAbility =
    isActiveCharacterActor(itemActor) &&
    settings.combatAbilities.includes(ability.name);

  const itemName = ability.name;
  const isAbilityUsed = initiativeAbility === itemName;
  const onClickUseForInitiative = useCallback(() => {
    if (!isActiveCharacterActor(itemActor)) return;
    void itemActor.update({
      system: {
        initiativeAbility: itemName,
      },
    });
  }, [itemActor, itemName]);

  return (
    <InputGrid
      className={css({ flex: "[1]", rowGap: "0.3em" })}
      // the notes fill what the other rows leave (a runtime value: Panda can't
      // build every combination of a template)
      style={{
        gridTemplateRows: `${isCombatAbility ? "auto " : ""}[notes] 1fr`,
      }}
    >
      {isCombatAbility && (
        <GridField label="Initiative">
          {isAbilityUsed ? (
            <span
              className={css({ display: "inline-block", paddingTop: "0.2em" })}
            >
              <Translate>Active</Translate> ✓
            </span>
          ) : (
            <ToolbarButton
              className={css({ display: "inline", marginLeft: "0.5em" })}
              onClick={onClickUseForInitiative}
            >
              Activate
            </ToolbarButton>
          )}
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
      {settings.useBoost && (
        <GridField label="Boost?">
          <Toggle checked={system.boost} onChange={methods.setBoost} />
        </GridField>
      )}
    </InputGrid>
  );
});
