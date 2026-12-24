import type { CSSProperties, KeyboardEvent, MouseEvent } from "react";

import { css, cx } from "../../styled-system/css";
import { Button } from "./Button";
import { TextInput } from "./TextInput";
import type { ValidationResult } from "./types";

type NumberLimits = {
  min?: number;
  max?: number;
  /** only accept whole numbers */
  integer?: boolean;
};

/** Read what's been typed as a number, or say why it can't be one */
export function validateNumber(
  text: string,
  { min, max, integer = false }: NumberLimits,
): ValidationResult {
  const num = Number(text);
  const reason = Number.isNaN(num)
    ? "Not a number"
    : integer && !Number.isInteger(num)
      ? "Not a whole number"
      : min !== undefined && num < min
        ? "Too low"
        : max !== undefined && num > max
          ? "Too high"
          : null;
  return reason === null
    ? { state: "succeeded", value: num }
    : { state: "failed", reasons: [reason] };
}

const adjust = (display: string, by: number, min?: number, max?: number) => {
  let result = Number(display) + by;
  if (Number.isNaN(result)) {
    result = 0;
  }
  if (max !== undefined) {
    result = Math.min(max, result);
  }
  if (min !== undefined) {
    result = Math.max(min, result);
  }
  return result.toString();
};

type NumberInputProps = {
  /** what's in the input, which may not be a number yet */
  display: string;
  /** from `validateNumber` */
  validation: ValidationResult;
  onChange: (display: string) => void;
  onFocus?: () => void;
  onBlur?: () => void;
  onEnter?: () => void;
  className?: string;
  style?: CSSProperties;
  min?: number;
  max?: number;
  disabled?: boolean;
  noPlusMinus?: boolean;
  smallButtons?: boolean;
  /** its name, for one with no label (in a `GridField`, say) to name it */
  label?: string;
};

/**
 * A number, with buttons to nudge it. It only shows what it's given: see
 * `AsyncNumberInput` for one which saves to a document.
 */
export const NumberInput = ({
  display,
  validation,
  onChange,
  onFocus,
  onBlur,
  onEnter,
  className,
  style,
  min,
  max,
  disabled,
  noPlusMinus = false,
  smallButtons = false,
  label,
}: NumberInputProps) => {
  const onClickInc = () => onChange(adjust(display, +1, min, max));
  const onClickDec = () => onChange(adjust(display, -1, min, max));

  /**
   * The WAI-ARIA spin button pattern: the input is the one control, and Up
   * and Down change it (Shift, or Page Up and Page Down, by ten). The
   * buttons are for the mouse, out of the Tab order and hidden from
   * screen readers, which hear the value change instead.
   */
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === "Enter" && onEnter) {
      event.preventDefault();
      onEnter();
      return;
    }
    const step = event.shiftKey ? 10 : 1;
    const by = {
      ArrowUp: step,
      ArrowDown: -step,
      PageUp: 10,
      PageDown: -10,
    }[event.key];
    if (by === undefined) {
      return;
    }
    event.preventDefault();
    onChange(adjust(display, by, min, max));
  };

  const showButtons = !noPlusMinus;
  // clicking a button leaves focus where it was (in the input, say)
  const keepFocus = (event: MouseEvent) => event.preventDefault();

  return (
    <div
      className={cx(
        className,
        css({
          display: "flex",
          flexDirection: "row",
          "& button": {
            lineHeight: "inherit",
            flexBasis: "min-content",
            flex: "[0]",
            padding: "0 0.25em",
            fontSize: smallButtons ? "0.6em" : undefined,
          },
        }),
      )}
      style={style}
    >
      {showButtons && (
        <Button
          onClick={onClickDec}
          disabled={disabled}
          tabIndex={-1}
          aria-hidden="true"
          onMouseDown={keepFocus}
        >
          <i className="fa fa-minus" />
        </Button>
      )}
      {showButtons && (
        <Button
          onClick={onClickInc}
          disabled={disabled}
          tabIndex={-1}
          aria-hidden="true"
          onMouseDown={keepFocus}
        >
          <i className="fa fa-plus" />
        </Button>
      )}
      <TextInput
        validation={validation}
        className={css({
          flex: "[1]",
          flexBasis: "min-content",
          userSelect: "text",
        })}
        value={display}
        onChange={onChange}
        onFocus={onFocus}
        onBlur={onBlur}
        onKeyDown={onKeyDown}
        disabled={disabled}
        ariaLabel={label}
        role="spinbutton"
        aria={{
          "aria-valuenow":
            validation.state === "succeeded" ? validation.value : undefined,
          "aria-valuemin": min,
          "aria-valuemax": max,
        }}
      />
    </div>
  );
};

NumberInput.displayName = "NumberInput";
