import { useContext, useEffect, useRef, useState } from "react";

import { getTranslated } from "../../functions/getTranslated";
import { systemLogger } from "../../functions/utilities";
import { useIsEditable } from "../../hooks/useIsEditable";
import type { AbilityItem } from "../../module/items/exports";
import type { PointsKind } from "../../module/items/setPoints";
import { setPoints } from "../../module/items/setPoints";
import { css, cx } from "../../styled-system/css";
import { button } from "../../styled-system/recipes";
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
  /** which points they are */
  kind: PointsKind;
  value: number;
  min?: number;
  max?: number;
};

const setLabels = { Pool: "SetPool", Rating: "SetRating" } as const;

/**
 * It's set when the popover closes, however that happens (Done, a click
 * outside, its sheet closing), unless it's cancelled, with the button or
 * Escape.
 */
export const PointsPanel = ({
  item,
  kind,
  value,
  min,
  max,
  close,
}: PointsPopoverProps & { close: () => void }) => {
  const [opened] = useState(String(value));
  const [display, setDisplay] = useState(opened);
  const ref = useRef<HTMLDivElement>(null);
  // it closes once: what comes after that (being unmounted, say) is nothing new
  const closedRef = useRef(false);
  const validation = validateNumber(display, { min, max });
  const isBlank = display.trim() === "";
  const canSet = validation.state === "succeeded" && !isBlank;

  const apply = () => {
    if (closedRef.current) return;
    closedRef.current = true;
    // it may have changed elsewhere since, so leave it if they did
    if (isBlank || display === opened) return;
    if (validation.state === "failed") {
      ui.notifications?.warn(
        getTranslated("PointsNotSet", { Entered: display }),
      );
      return;
    }
    setPoints(item, kind, validation.value).catch((error: unknown) => {
      systemLogger.error(`Failed to set the ${kind}`, error);
      ui.notifications?.error(getTranslated("SetPointsFailed"));
    });
  };
  const applyRef = useRef(apply);
  useEffect(() => {
    applyRef.current = apply;
  });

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
        <GridField label={kind}>
          <NumberInput
            display={display}
            validation={validation}
            onChange={setDisplay}
            onEnter={() => {
              if (canSet) close();
            }}
            min={min}
            max={max}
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
 * An ability's pool or rating, which opens a popover to change it: rules
 * change these most of the time, so it takes a moment more to do by hand. Just
 * the number, for someone who can't change it.
 */
export const PointsPopover = (props: PointsPopoverProps) => {
  const isEditable = useIsEditable();
  // for the field's label to open it
  const id = useContext(IdContext);
  const { kind, value } = props;
  if (!isEditable) {
    return (
      <span
        data-testid={`${kind.toLowerCase()}-value`}
        className={css({ display: "inline-block", paddingTop: "0.2em" })}
      >
        {value}
      </span>
    );
  }
  return (
    <RollPopover
      trigger={value}
      triggerProps={{
        id,
        className: cx(
          button({ kind: "default" }),
          css({
            width: "100%",
            flex: "1",
            // about as tall as an input, whatever the theme's line height (the
            // refresh button beside it stretches to match)
            minHeight: "1.875em",
          }),
        ),
        title: getTranslated(setLabels[kind]),
        "aria-label": `${getTranslated(kind)}: ${value}`,
      }}
      label={getTranslated(setLabels[kind])}
      narrow
    >
      {(close) => <PointsPanel {...props} close={close} />}
    </RollPopover>
  );
};

PointsPopover.displayName = "PointsPopover";
