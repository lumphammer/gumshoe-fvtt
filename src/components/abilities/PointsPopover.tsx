import { useContext, useEffect, useRef, useState } from "react";

import { getTranslated } from "../../functions/getTranslated";
import { systemLogger } from "../../functions/utilities";
import { useIsEditable } from "../../hooks/useIsEditable";
import type { AbilityItem } from "../../module/items/exports";
import { setPoints } from "../../module/items/setPoints";
import { css, cx } from "../../styled-system/css";
import { row } from "../../styled-system/recipes";
import { RollPopover } from "../characters/RollPopover";
import { IdContext } from "../IdContext";
import { Button } from "../inputs/Button";
import { GridField } from "../inputs/GridField";
import { InputGrid } from "../inputs/InputGrid";
import { NumberInput, validateNumber } from "../inputs/NumberInput";
import { Translate } from "../Translate";

type PointsPopoverProps = {
  /** Only to write through */
  item: AbilityItem;
  pool: number;
  rating: number;
  minPool?: number;
  /** the most the pool can be: a number, its rating, or anything */
  maxPool: number | "rating" | null;
  maxRating?: number;
};

/** An input for some points, which knows if they've been changed */
const usePointsField = (value: number) => {
  // it may change elsewhere while this is open, so if this one's left alone,
  // it isn't set
  const [opened] = useState(String(value));
  const [display, setDisplay] = useState(opened);
  return {
    display,
    setDisplay,
    isBlank: display.trim() === "",
    isChanged: display.trim() !== "" && display !== opened,
  };
};

/**
 * They're set when the popover closes, however that happens (Done, a click
 * outside, its sheet closing), unless it's cancelled, with the button or
 * Escape.
 */
export const PointsPanel = ({
  item,
  pool,
  rating,
  minPool,
  maxPool,
  maxRating,
  close,
}: PointsPopoverProps & { close: () => void }) => {
  const poolField = usePointsField(pool);
  const ratingField = usePointsField(rating);
  const ref = useRef<HTMLDivElement>(null);
  // it closes once: what comes after that (being unmounted, say) is nothing new
  const closedRef = useRef(false);

  const ratingLimits = { min: 0, max: maxRating };
  const ratingValidation = validateNumber(ratingField.display, ratingLimits);
  const newRating =
    ratingField.isChanged && ratingValidation.state === "succeeded"
      ? ratingValidation.value
      : rating;
  const poolLimits = {
    min: minPool,
    max: maxPool === "rating" ? newRating : (maxPool ?? undefined),
  };
  // one that's left alone is fine as it is, even if it's over its limit
  const poolValidation = validateNumber(
    poolField.display,
    poolField.isChanged ? poolLimits : {},
  );
  const isPoolValid =
    poolValidation.state === "succeeded" && !poolField.isBlank;
  const isRatingValid =
    ratingValidation.state === "succeeded" && !ratingField.isBlank;
  const canSet = isPoolValid && isRatingValid;

  const apply = () => {
    if (closedRef.current) return;
    closedRef.current = true;
    if (!poolField.isChanged && !ratingField.isChanged) return;
    if (!isPoolValid || !isRatingValid) {
      ui.notifications?.warn(
        getTranslated("PointsNotSet", {
          Entered: isRatingValid ? poolField.display : ratingField.display,
        }),
      );
      return;
    }
    setPoints(item, {
      ...(poolField.isChanged && { pool: poolValidation.value }),
      ...(ratingField.isChanged && { rating: ratingValidation.value }),
    }).catch((error: unknown) => {
      systemLogger.error("Failed to set the pool or rating", error);
      ui.notifications?.error(getTranslated("SetPointsFailed"));
    });
  };
  const applyRef = useRef(apply);
  useEffect(() => {
    applyRef.current = apply;
  });

  const onEnter = () => {
    if (canSet) close();
  };

  const cancel = () => {
    closedRef.current = true;
    close();
  };

  useEffect(() => {
    // strict mode unmounts it and mounts it again to begin with
    closedRef.current = false;
    const popover = ref.current?.closest("[popover]");
    const view = popover?.ownerDocument.defaultView;
    // before the click that closed it does anything else, such as a test
    const onBeforeToggle = (e: Event) => {
      if ((e as ToggleEvent).newState === "closed") applyRef.current();
    };
    // wherever the focus is: the browser closes it for Escape itself
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !e.isComposing) closedRef.current = true;
    };
    popover?.addEventListener("beforetoggle", onBeforeToggle);
    view?.addEventListener("keydown", onKeyDown, { capture: true });
    return () => {
      popover?.removeEventListener("beforetoggle", onBeforeToggle);
      view?.removeEventListener("keydown", onKeyDown, { capture: true });
      applyRef.current();
    };
  }, []);

  // ready to type over
  useEffect(() => {
    const input = ref.current?.querySelector("input");
    input?.focus();
    input?.select();
  }, []);

  return (
    <div ref={ref} data-testid="points-panel">
      <InputGrid>
        <GridField label="Pool">
          <NumberInput
            display={poolField.display}
            validation={poolValidation}
            onChange={poolField.setDisplay}
            onEnter={onEnter}
            {...poolLimits}
          />
        </GridField>
        <GridField label="Rating">
          <NumberInput
            display={ratingField.display}
            validation={ratingValidation}
            onChange={ratingField.setDisplay}
            onEnter={onEnter}
            {...ratingLimits}
          />
        </GridField>
      </InputGrid>
      <div
        className={css({ display: "flex", gap: "0.3em", marginTop: "0.5em" })}
      >
        <Button
          className={css({ flex: "1" })}
          disabled={!canSet}
          onClick={close}
        >
          <Translate>Done</Translate>
        </Button>
        <Button className={css({ flex: "1" })} onClick={cancel}>
          <Translate>Cancel</Translate>
        </Button>
      </div>
    </div>
  );
};

/**
 * An ability's pool and rating, which open a popover to change them: rules
 * change these most of the time, so it takes a moment more to do by hand. Just
 * the numbers, for someone who can't change them.
 */
export const PointsPopover = (props: PointsPopoverProps) => {
  const isEditable = useIsEditable();
  // for the field's label to open it
  const id = useContext(IdContext);
  const { pool, rating } = props;
  const points = (
    <>
      <span data-testid="pool-value">{pool}</span>/
      <span data-testid="rating-value">{rating}</span>
    </>
  );
  // figures rather than a button, to stand out from the buttons around them
  const look = css({
    fontSize: "1.3em",
    lineHeight: "1.2",
    padding: "0.1em 0.4em",
    whiteSpace: "nowrap",
  });
  if (!isEditable) return <span className={look}>{points}</span>;
  return (
    <RollPopover
      trigger={points}
      triggerProps={{
        id,
        className: cx(
          row({ interactive: true }),
          look,
          css({
            width: "auto",
            height: "auto",
            minHeight: "0",
            margin: "0",
            border: "none",
            borderRadius: "standard",
            backgroundColor: "transparent",
            fontFamily: "inherit",
            boxShadow: "none",
          }),
        ),
        title: getTranslated("EditPoolAndRating"),
        "aria-label": `${getTranslated("EditPoolAndRating")}: ${getTranslated(
          "PoolOfRating",
          { Pool: String(pool), Rating: String(rating) },
        )}`,
      }}
      label={getTranslated("EditPoolAndRating")}
      narrow
      towards="end"
    >
      {(close) => <PointsPanel {...props} close={close} />}
    </RollPopover>
  );
};

PointsPopover.displayName = "PointsPopover";
