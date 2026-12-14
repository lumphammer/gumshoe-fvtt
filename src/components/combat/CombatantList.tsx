import type { DragEndEvent, MeasuringConfiguration } from "@dnd-kit/core";
import {
  closestCenter,
  DndContext,
  KeyboardSensor,
  MeasuringStrategy,
  PointerSensor,
  useSensor,
  useSensors,
} from "@dnd-kit/core";
import {
  restrictToParentElement,
  restrictToVerticalAxis,
} from "@dnd-kit/modifiers";
import {
  SortableContext,
  sortableKeyboardCoordinates,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { memo, useCallback, useState } from "react";

import { isClassicCombat } from "../../module/combat/classicCombat";
import { CombatantRow } from "./CombatantRow/CombatantRow";
import { CombatRoundContext } from "./CombatantRow/CombatantTurnContext";
import { useTrackerContext } from "./TrackerContext";
import { css, cx } from "../../styled-system/css";

// https://github.com/clauderic/dnd-kit/discussions/684#discussioncomment-2462985
const measuringConfig: MeasuringConfiguration = {
  droppable: {
    strategy: MeasuringStrategy.Always,
  },
};

// kept stable: a new options object makes new sensors, which gives every row
// new drag listeners, so every row's content re-renders
const keyboardSensorOptions = {
  coordinateGetter: sortableKeyboardCoordinates,
};

export const CombatantList = memo(function CombatantList() {
  const { combat, combatState, turnIds } = useTrackerContext();

  if (combat === null) {
    throw new Error("No active combat found");
  }

  const sensors = useSensors(
    useSensor(PointerSensor),
    useSensor(KeyboardSensor, keyboardSensorOptions),
  );

  // the order from drags not saved yet, shown instead of the combat's until
  // every one in flight has finished. Showing the combat's as soon as it
  // changed would jump back whenever an earlier drag's save arrived while a
  // later one was still on its way
  const [pending, setPending] = useState<{
    combatId: string | null;
    ids: string[];
    inFlight: number;
  } | null>(null);
  const ids =
    pending !== null && pending.combatId === combat.id ? pending.ids : turnIds;
  // (dnd-kit wants a mutable array)
  const sortableIds = [...ids];

  // from the tracker's state, not the live combat (the same object when the
  // turn changes)
  const turn = combatState?.turn ?? null;
  const activeId = turn !== null ? (turnIds[turn] ?? null) : null;

  const handleDragEnd = useCallback(
    (event: DragEndEvent) => {
      if (!isClassicCombat(combat)) {
        return;
      }
      const {
        active,
        over,
        delta: { y },
      } = event;
      // dropped where it started (or nowhere): nothing moves. (Going on would
      // look for `over` after taking `active` out, and put it back in the
      // wrong place)
      if (over === null || active.id === over.id) return;
      const newIds = ids.filter((id) => id !== active.id);
      const modifier = y < 0 ? 0 : 1;
      const insertionIndex = newIds.indexOf(over.id.toString()) + modifier;
      newIds.splice(insertionIndex, 0, active.id.toString());
      setPending((p) => ({
        combatId: combat.id,
        ids: newIds,
        inFlight: (p?.combatId === combat.id ? p.inFlight : 0) + 1,
      }));
      // the update has been applied here (so the combat's order is this
      // drag's, or a later one's) by the time it settles; if it failed, the
      // combat's order is the one to show
      void combat.system
        .moveCombatant(
          active.id.toString(),
          over.id.toString(),
          y < 0 ? "up" : "down",
        )
        .finally(() => {
          // (another combat's drags, if the tracker has switched, are theirs
          // to clear)
          setPending((p) =>
            p === null || p.combatId !== combat.id
              ? p
              : p.inFlight <= 1
                ? null
                : { ...p, inFlight: p.inFlight - 1 },
          );
        });
    },
    [combat, ids],
  );

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragEnd={handleDragEnd}
      modifiers={[restrictToVerticalAxis, restrictToParentElement]}
      measuring={measuringConfig}
    >
      <CombatRoundContext.Provider value={combatState?.round ?? 0}>
        <SortableContext
          items={sortableIds}
          strategy={verticalListSortingStrategy}
        >
          {/* we need to wrap the actual tracker ol in another element so that
          foundry's autosizing works */}
          <div
            className={cx(
              "combat-tracker",
              css({
                flex: "[1]",
              }),
            )}
          >
            <ol
              // see investigator-combatant-list in the LESS for why we add this class
              className={cx(
                "plain investigator-combatant-list",
                css({
                  position: "relative",
                  flex: "[1]",
                }),
              )}
            >
              {ids.map((id) => {
                const combatant = combat.turns.find((x) => x.id === id);
                if (!combatant) return null;
                return (
                  <CombatantRow
                    key={id}
                    // rows are memoised, so whose turn it is comes from here
                    active={activeId === id}
                    combatant={combatant}
                  />
                );
              })}
            </ol>
          </div>
        </SortableContext>
      </CombatRoundContext.Provider>
    </DndContext>
  );
});
