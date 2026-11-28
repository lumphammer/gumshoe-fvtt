import { memo } from "react";

import type { AbilityItem } from "../../module/items/exports";
import type { DeepReadonly } from "../../module/snapshots/createSnapshotStore";
import { css, cx } from "../../styled-system/css";
import { badge } from "../../styled-system/recipes";
import type { SituationalModifier } from "../../types";
import { clickable } from "../clickable";

interface SituationalModifierBadgeProps {
  situationalModifier: DeepReadonly<SituationalModifier>;
  isActive: boolean;
  /** Only to toggle the modifier */
  ability: AbilityItem;
  /** `sm` in a dense list (an ability's row) */
  size?: "sm" | "md";
}

/**
 * A situational modifier, as a badge that toggles it. Active is pressed. Just
 * the modifier for an ability that isn't on an actor, which can't be rolled.
 */
export const SituationalModifierBadge = memo(function SituationalModifierBadge({
  situationalModifier: { situation, modifier, id },
  isActive,
  ability,
  size,
}: SituationalModifierBadgeProps) {
  const className = cx(badge({ size }), css({ marginInline: "0.25em" }));
  const label = (
    <>
      {situation}: {modifier >= 0 && "+"}
      {modifier}
    </>
  );
  // an item keeps its parent for life, so this can be read live
  if (!ability.isOwned) {
    return <span className={className}>{label}</span>;
  }
  const toggle = () => {
    ability.system.toggleSituationalModifier(id);
  };
  return (
    <a
      {...clickable(toggle)}
      aria-pressed={isActive}
      data-interactive
      className={className}
    >
      {label}
      {/* aria-pressed says it already */}
      <span
        aria-hidden="true"
        className={css({
          display: "inline-block",
          paddingLeft: "0.25em",
          width: "1em",
          fontWeight: "bold",
        })}
      >
        {isActive ? "✓" : "✗"}
      </span>
    </a>
  );
});
