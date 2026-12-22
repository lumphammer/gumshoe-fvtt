import { memo, useCallback } from "react";

import { useIsEditable } from "../../hooks/useIsEditable";
import { getTranslated } from "../../functions/getTranslated";
import { css } from "../../styled-system/css";
import { button } from "../../styled-system/recipes";
import { isActivationKey, keyboardFocus } from "../clickable";

type PoolCheckboxProps = {
  value: number;
  selected: boolean;
  /** the one pip of its tracker in the Tab order (`PoolTracker`) */
  tabStop: boolean;
  onClick: (value: number) => void;
  /**
   * what the ability's rating supports which needs this rating (a Pillar of
   * Sanity on 3, 6 or 9), by name, or null for room for one
   */
  marker?: { name: string | null };
};

/** A little column: a Pillar of Sanity, standing */
const pillarPath =
  "M0 0h9v1.6H0zM1.2 1.6h1.3v7.8H1.2zM3.9 1.6h1.3v7.8H3.9zM6.5 1.6h1.3v7.8H6.5zM0 9.4h9V11H0z";
/** and one that's fallen, for room for another */
const brokenPillarPath =
  "M0 0h4v1.6H0zM1.2 1.6h1.3v3L1.2 6zM3.9 1.6h1.3v2.4L3.9 5zM6.5 4.8h1.3v4.6H6.5zM0 9.4h9V11H0z";

/**
 * One of a pool tracker's values, as a radio in its group: the arrow keys
 * move between them (`PoolTracker`)
 */
export const PoolCheckbox = memo(function PoolCheckbox({
  value,
  selected,
  tabStop,
  onClick: onClickProp,
  marker,
}: PoolCheckboxProps) {
  const onClick = useCallback(() => {
    onClickProp(value);
  }, [onClickProp, value]);
  const isEditable = useIsEditable();

  return (
    <a
      role="radio"
      aria-checked={selected}
      aria-disabled={!isEditable}
      tabIndex={isEditable ? (tabStop ? 0 : -1) : undefined}
      {...(isEditable ? keyboardFocus : {})}
      onClick={isEditable ? onClick : undefined}
      onKeyDown={
        isEditable
          ? (event) => {
              if (isActivationKey(event) && !event.repeat) {
                event.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      data-value={value}
      // a pip, pressed when it's the pool's value
      data-interactive
      data-pressed={selected || undefined}
      className={button({ kind: "pip" })}
      style={marker ? { position: "relative" } : undefined}
      title={
        marker ? (marker.name ?? getTranslated("RoomForAnother")) : undefined
      }
    >
      {value}
      {marker && (
        <svg
          aria-hidden
          data-testid="detail-marker"
          data-empty={marker.name === null || undefined}
          viewBox="0 0 9 11"
          className={css({
            position: "absolute",
            top: "0",
            right: "0",
            width: "0.5em",
            height: "0.62em",
            fill: "currentColor",
            pointerEvents: "none",
            "&[data-empty]": { opacity: "0.45" },
          })}
        >
          <path d={marker.name === null ? brokenPillarPath : pillarPath} />
        </svg>
      )}
    </a>
  );
});
