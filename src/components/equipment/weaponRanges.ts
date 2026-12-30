import { getTranslated, getTranslatedOr } from "../../functions/getTranslated";
import type { WeaponSystemData } from "../../module/items/weapon";

export type WeaponRangeOption = {
  name: string;
  label: string;
  fullLabel: string;
  damage: number;
  /** points needed to shoot at this range at all */
  spend: number;
};

/** The ranges a weapon has, whether or not the world's rules allow them */
export function getConfiguredRanges(
  system: Omit<WeaponSystemData, "notes">,
): WeaponRangeOption[] {
  return [
    {
      name: "point blank",
      label: getTranslatedOr("PointBlankShort", "Point Blank"),
      fullLabel: getTranslated("Point Blank"),
      enabled: system.isPointBlank,
      damage: system.pointBlankDamage,
      spend: system.pointBlankSpend,
    },
    {
      name: "close range",
      label: getTranslatedOr("CloseRangeShort", "Close Range"),
      fullLabel: getTranslated("Close Range"),
      enabled: system.isCloseRange,
      damage: system.closeRangeDamage,
      spend: system.closeRangeSpend,
    },
    {
      name: "near range",
      label: getTranslatedOr("NearRangeShort", "Near Range"),
      fullLabel: getTranslated("Near Range"),
      enabled: system.isNearRange,
      damage: system.nearRangeDamage,
      spend: system.nearRangeSpend,
    },
    {
      name: "long range",
      label: getTranslatedOr("LongRangeShort", "Long Range"),
      fullLabel: getTranslated("Long Range"),
      enabled: system.isLongRange,
      damage: system.longRangeDamage,
      spend: system.longRangeSpend,
    },
    {
      name: "extended range",
      label: getTranslatedOr("ExtendedRangeShort", "Extended Range"),
      fullLabel: getTranslated("Extended Range"),
      enabled: system.isExtendedRange,
      damage: system.extendedRangeDamage,
      spend: system.extendedRangeSpend,
    },
  ].filter((range) => range.enabled);
}

/**
 * Only the ranges the weapon can fire at with the world's rules: without
 * Extended Range, neither that band nor a range with a spend is one of them
 * (so one weapon serves whether the rule is used or not: Trail of Cthulhu's
 * Purist pistols stop at Near, its Pulp ones pay for Long)
 */
export function getUsableRanges(
  configured: readonly WeaponRangeOption[],
  useExtendedRange: boolean,
): WeaponRangeOption[] {
  return configured.filter(
    (range) =>
      useExtendedRange ||
      (range.name !== "extended range" && range.spend === 0),
  );
}

export const getRangeHover = (range: { fullLabel: string; spend: number }) =>
  range.spend > 0
    ? getTranslated("RangeCostsN", {
        Range: range.fullLabel,
        N: String(range.spend),
      })
    : range.fullLabel;

/** For `CheckButtons`: the value is the range's place in the list */
export const getRangeOptions = (ranges: readonly WeaponRangeOption[]) =>
  ranges.map((range, index) => ({
    label: range.spend > 0 ? `${range.label} · ${range.spend}` : range.label,
    hover: getRangeHover(range),
    value: index,
    enabled: true,
  }));
