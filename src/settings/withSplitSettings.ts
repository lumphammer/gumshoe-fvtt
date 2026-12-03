/**
 * Settings which used to be one: a preset or export from before the split
 * sets only the old one, which meant both. A value given for the new one wins.
 */
export const withSplitSettings = <
  T extends { useExtendedRange?: boolean; useRangeSpends?: boolean },
>(
  values: T,
): T =>
  values.useRangeSpends === undefined && values.useExtendedRange !== undefined
    ? { ...values, useRangeSpends: values.useExtendedRange }
    : values;
