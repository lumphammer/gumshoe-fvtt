import { memo, useState } from "react";

import { getTranslated } from "../../functions/getTranslated";
import { useActorSnapshot } from "../../hooks/useActorSnapshot";
import { useIsEditable } from "../../hooks/useIsEditable";
import { useItemSelector } from "../../hooks/useItemSnapshot";
import { useItemSheetContext } from "../../hooks/useSheetContexts";
import { useSystemMethods } from "../../hooks/useSystemMethods";
import type { DedicatedPoolSystemData } from "../../module/items/dedicatedPool";
import {
  assertDedicatedPoolItem,
  type DedicatedPoolItem,
} from "../../module/items/dedicatedPool";
import type { DeepReadonly } from "../../module/snapshots/createSnapshotStore";
import { css } from "../../styled-system/css";
import { absoluteCover } from "../absoluteCover";
import { BondConfig } from "../bonds/BondConfig";
import { AsyncNumberInput } from "../inputs/AsyncNumberInput";
import { Button } from "../inputs/Button";
import { GridField } from "../inputs/GridField";
import { InputGrid } from "../inputs/InputGrid";
import { ItemRowButton } from "../inputs/ItemRowButton";
import { OtherableDropDown } from "../inputs/OtherableDropDown";
import { RichTextEditor } from "../inputs/RichTextEditor";
import { Toggle } from "../inputs/Toggle";
import { ModeSelect } from "../ItemSheetFramework/ModeSelect";
import { ItemSheetFramework } from "../ItemSheetFramework/SheetFramework";
import { ItemSheetMode } from "../ItemSheetFramework/types";
import { Translate } from "../Translate";
import { getKnownAbilityNames } from "./getKnownAbilityNames";
import { PoolSpendFields } from "./PoolSpendFields";
import { getScopeText } from "./scopeText";

type PartProps = {
  /** only to write through */
  item: DedicatedPoolItem;
  system: DeepReadonly<DedicatedPoolSystemData>;
};

/** What's left, what it works for and its notes, and spending it if it's owned */
const DedicatedPoolMain = ({ item, system }: PartProps) => {
  const methods = useSystemMethods(item);
  const isEditable = useIsEditable();
  const canSpend = item.actor !== null && isEditable;
  const scope = getScopeText(system);

  return (
    <InputGrid
      className={css(absoluteCover)}
      // the notes fill the rest
      style={{ gridTemplateRows: `repeat(${canSpend ? 4 : 2}, auto) 1fr` }}
    >
      <GridField label="Points">
        <span data-testid="dedicated-pool-points">
          {system.pool}/{system.rating}
        </span>
      </GridField>
      <GridField label="WorksFor">
        {scope === "" ? (
          <i>
            <Translate>WorksForNothingYet</Translate>
          </i>
        ) : (
          scope
        )}
      </GridField>
      {canSpend && <PoolSpendFields item={item} pool={system.pool} />}
      <div className={css({ position: "relative", gridColumn: "1/-1" })}>
        <RichTextEditor
          html={system.notes}
          onSave={methods.setNotes}
          name="notes"
        />
      </div>
    </InputGrid>
  );
};

/** How many points, and which abilities it works for */
const DedicatedPoolConfig = ({ item, system }: PartProps) => {
  const methods = useSystemMethods(item);
  const isEditable = useIsEditable();
  const actorNames = useActorSnapshot(item.actor, (actor) =>
    actor?.items
      .filter(
        ({ type }) =>
          type === "investigativeAbility" || type === "generalAbility",
      )
      .map(({ name }) => name),
  );
  // so the rows after a removed one start afresh (each remembers whether
  // it's showing a name of your own)
  const [removals, setRemovals] = useState(0);
  const names = getKnownAbilityNames(actorNames);

  return (
    <BondConfig item={item}>
      <GridField label="Rating">
        <AsyncNumberInput
          value={system.rating}
          onChange={methods.setRatingAndRefreshPool}
          min={0}
        />
      </GridField>
      <GridField label="Manually adjust pool">
        <AsyncNumberInput
          value={system.pool}
          onChange={methods.setPool}
          min={0}
        />
      </GridField>
      <GridField label="AnyInvestigativeAbility">
        <Toggle
          checked={system.anyInvestigative}
          onChange={(checked) => void methods.setAnyInvestigative(checked)}
        />
      </GridField>
      <GridField label="WorksFor" noLabel>
        <div
          className={css({
            display: "flex",
            flexDirection: "column",
            gap: "0.3em",
          })}
        >
          {system.abilities.map((name, i) => (
            <div
              key={`${removals}-${i}`}
              data-testid="pool-ability"
              className={css({ display: "flex", gap: "0.3em" })}
            >
              <OtherableDropDown
                className={css({ flex: "1" })}
                value={name}
                onChange={(newName) => methods.setAbility(i, newName)}
                pickerValues={names}
                label={getTranslated("AbilityN", { N: String(i + 1) })}
              />
              <ItemRowButton
                label={getTranslated("Remove")}
                icon="fa-trash"
                disabled={!isEditable}
                onClick={() => {
                  void methods
                    .removeAbility(i)
                    .then(() => setRemovals((n) => n + 1));
                }}
              />
            </div>
          ))}
          <Button
            className={css({ margin: "0" })}
            disabled={!isEditable}
            onClick={() => void methods.addAbility()}
          >
            <i className="fa fa-plus" /> <Translate>Add ability</Translate>
          </Button>
        </div>
      </GridField>
    </BondConfig>
  );
};

/**
 * A dedicated pool's sheet (Trail of Cthulhu 2e, PG p. 81). Reads it through a
 * snapshot, and is memoised (it has no props).
 */
export const DedicatedPoolSheet = memo(function DedicatedPoolSheet() {
  const { item } = useItemSheetContext();
  assertDedicatedPoolItem(item);
  const system = useItemSelector(item, (snapshot) => snapshot.system);

  return (
    <ItemSheetFramework>
      <ModeSelect mode={ItemSheetMode.Main}>
        <DedicatedPoolMain item={item} system={system} />
      </ModeSelect>
      <ModeSelect mode={ItemSheetMode.Config}>
        <DedicatedPoolConfig item={item} system={system} />
      </ModeSelect>
    </ItemSheetFramework>
  );
});
