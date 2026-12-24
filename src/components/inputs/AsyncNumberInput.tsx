import React, { useCallback } from "react";

import { useAsyncUpdate } from "../../hooks/useAsyncUpdate";
import { NumberInput, validateNumber } from "./NumberInput";

type AsyncNumberInputProps = {
  value: undefined | number;
  /** return the save's promise, so what's shown waits for it (see `useAsyncUpdate`) */
  onChange: (newValue: number) => void | PromiseLike<unknown>;
  className?: string;
  style?: React.CSSProperties;
  min?: number;
  max?: number;
  /** only accept whole numbers */
  integer?: boolean;
  disabled?: boolean;
  noPlusMinus?: boolean;
  smallButtons?: boolean;
  /** its name, for one with no label (in a `GridField`, say) to name it */
  label?: string;
};

export const AsyncNumberInput = React.memo<AsyncNumberInputProps>(
  ({
    value,
    onChange: onChangeOrig,
    className,
    style,
    min,
    max,
    integer = false,
    disabled,
    noPlusMinus = false,
    smallButtons = false,
    label,
  }) => {
    const validate = useCallback(
      (text: string) => validateNumber(text, { min, max, integer }),
      [integer, max, min],
    );

    const onChangeString = useCallback(
      (text: string) => {
        const result = validate(text);
        if (result.state === "succeeded") {
          return onChangeOrig(result.value);
        }
      },
      [onChangeOrig, validate],
    );

    const { display, onBlur, onChange, onFocus } = useAsyncUpdate(
      (value || 0).toString(),
      onChangeString,
    );

    return (
      <NumberInput
        display={display}
        validation={validate(display)}
        onChange={onChange}
        onFocus={onFocus}
        onBlur={onBlur}
        className={className}
        style={style}
        min={min}
        max={max}
        disabled={disabled}
        noPlusMinus={noPlusMinus}
        smallButtons={smallButtons}
        label={label}
      />
    );
  },
);

AsyncNumberInput.displayName = "AsyncNumberInput";
