import { useContext, useEffect, useRef, useState } from "react";

import { getTranslated } from "../../functions/getTranslated";
import { systemLogger } from "../../functions/utilities";
import { useIsEditable } from "../../hooks/useIsEditable";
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
  /** which points they are */
  kind: "Pool" | "Rating";
  value: number;
  min?: number;
  max?: number;
  onSet: (value: number) => Promise<unknown>;
};

const setLabels = { Pool: "SetPool", Rating: "SetRating" } as const;

const PointsPanel = ({
  kind,
  value,
  min,
  max,
  onSet,
  onDone,
}: PointsPopoverProps & {
  /** once it's set, to close the popover */
  onDone: () => void;
}) => {
  const [display, setDisplay] = useState(String(value));
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const validation = validateNumber(display, { min, max });
  const canSet =
    !busy && validation.state === "succeeded" && display.trim() !== "";

  // ready to type over
  useEffect(() => {
    const input = ref.current?.querySelector("input");
    input?.focus();
    input?.select();
  }, []);

  const onClickSet = () => {
    if (!canSet) return;
    setBusy(true);
    onSet(validation.value)
      .then(onDone)
      .catch((error: unknown) => {
        systemLogger.error(`Failed to set the ${kind}`, error);
        ui.notifications?.error(getTranslated("SetPointsFailed"));
      })
      .finally(() => setBusy(false));
  };

  return (
    <div ref={ref} data-testid="points-panel">
      <InputGrid>
        <GridField label={kind}>
          <NumberInput
            display={display}
            validation={validation}
            onChange={setDisplay}
            onEnter={onClickSet}
            min={min}
            max={max}
          />
        </GridField>
      </InputGrid>
      <Button
        className={css({ width: "100%", margin: "0.5em 0 0" })}
        disabled={!canSet}
        onClick={onClickSet}
      >
        <Translate>Set</Translate>
      </Button>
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
      {(close) => <PointsPanel {...props} onDone={close} />}
    </RollPopover>
  );
};

PointsPopover.displayName = "PointsPopover";
