import type { ReactNode } from "react";
import { useContext } from "react";

import { customSystem } from "../../constants";
import { getTranslated } from "../../functions/getTranslated";
import { useItemPacks } from "../../hooks/useItemPacks";
import { useRuntimeRegistries } from "../../hooks/useRuntimeRegistries";
import { getAutofireRules } from "../../module/attacks/marginAutofire";
import type { ZeroRatedRules } from "../../module/zeroRated/rules";
import { getListChanges, getListItems } from "../../settings/compareSettings";
import { mutedText } from "../../styled-system/recipes";
import { Translate } from "../Translate";
import { StateContext } from "./contexts";
import { type PageSetting, settingPages } from "./settingPages";

/** Settings, or a preset, which might not have them all */
export type SettingValues = Partial<Record<PageSetting, unknown>>;

const choiceLabels: Partial<Record<PageSetting, Record<string, string>>> = {
  initiativeOrder: {
    ratingThenPool: "Rating, then pool",
    poolThenRating: "Pool, then rating",
  },
  investigativeAbilityLayout: {
    grouped: "Grouped by category",
    list: "All in one list",
  },
  generalAbilityLayout: {
    grouped: "Grouped by category",
    list: "All in one list",
  },
};

const autofireLabels = {
  none: "AutofireRulesNone",
  lethality: "AutofireRulesLethality",
  margin: "AutofireRulesMargin",
};

const zeroRatedLabels = [
  ["needsRating", "Needs a rating to use?"],
  ["difficultyModifier", null],
  ["oneIsDamagingFailure", "A roll of 1 is a damaging failure?"],
  ["damageModifier", "Damage modifier"],
] as const satisfies readonly [keyof ZeroRatedRules, string | null][];

const Lines = ({ lines }: { lines: string[] }) =>
  lines.map((line, i) => <div key={i}>{line}</div>);

const formatSimple = (value: unknown): string => {
  if (typeof value === "boolean") return getTranslated(value ? "On" : "Off");
  if (value === "" || value === null || value === undefined) {
    return getTranslated("None");
  }
  return typeof value === "string" ? value : JSON.stringify(value);
};

/** The rules which aren't the same in all of the columns. */
const ZeroRatedValue = ({
  setting,
  value,
  columns,
}: {
  setting: "zeroRatedTests" | "zeroRatedAttacks";
  value: ZeroRatedRules;
  columns: SettingValues[];
}) => (
  <Lines
    lines={zeroRatedLabels
      .filter(([key]) =>
        columns.some(
          (column) =>
            (column[setting] as ZeroRatedRules | undefined)?.[key] !==
            value[key],
        ),
      )
      .map(([key, label]) => {
        const name = getTranslated(
          label ??
            (setting === "zeroRatedTests"
              ? "Difficulty modifier"
              : "Hit Threshold modifier"),
        );
        // (some are questions)
        return `${name}${name.endsWith("?") ? "" : ":"} ${formatSimple(value[key])}`;
      })}
  />
);

const ListValue = ({
  setting,
  value,
  base,
}: {
  setting: PageSetting;
  value: unknown;
  base: unknown;
}) => {
  const itemPacks = useItemPacks();
  // two modules' packs can have the same name
  const getPackName = (collection: string) => {
    const label = itemPacks.find(({ id }) => id === collection)?.label;
    if (label === undefined) return collection;
    return itemPacks.some((p) => p.id !== collection && p.label === label)
      ? `${label} (${collection})`
      : label;
  };
  const changes = base === value ? undefined : getListChanges(base, value);
  if (!changes) {
    const count = getListItems(value)?.length ?? 0;
    return (
      <Translate values={{ N: String(count) }}>
        {count === 1 ? "One item" : "N items"}
      </Translate>
    );
  }
  const isPacks = setting === "newPCPacks" || setting === "newNPCPacks";
  const describe = (key: string, names: string[]) =>
    names.length > 0
      ? [
          getTranslated(key, {
            Names: names
              .map((name) =>
                isPacks ? getPackName(name) : name || getTranslated("Unnamed"),
              )
              .join(", "),
          }),
        ]
      : [];
  return (
    <Lines
      lines={[
        ...describe("ItemsAdded", changes.added),
        ...describe("ItemsRemoved", changes.removed),
        ...describe("ItemsChanged", changes.changed),
        ...(changes.reordered && settingPages[setting].isUnordered !== true
          ? [getTranslated("In a different order")]
          : []),
      ]}
    />
  );
};

/**
 * A setting's value, in words. A list is how it differs from the one in
 * `base`, or how long it is if they're the same.
 */
export const SettingValue = ({
  setting,
  from,
  base,
  columns,
}: {
  setting: PageSetting;
  from: SettingValues;
  base: SettingValues;
  /** everywhere else it's being shown from */
  columns: SettingValues[];
}): ReactNode => {
  const { presets, themes } = useRuntimeRegistries();
  const { settings: draft } = useContext(StateContext);
  const value = from[setting];

  const getNameOf = (
    installed: Record<string, { displayName: string }>,
    id: string,
  ) =>
    Object.hasOwn(installed, id)
      ? installed[id].displayName
      : getTranslated("NameNotInstalled", { Name: id });

  if (setting === "systemPreset") {
    return value === customSystem ? (
      <Translate>Custom</Translate>
    ) : (
      getNameOf(presets, String(value))
    );
  }
  if (setting === "defaultThemeName") return getNameOf(themes, String(value));
  if (setting === "defaultTestDifficulty" && value === null) {
    return <Translate>Ask the GM</Translate>;
  }
  if (setting === "pillarLossStat" && typeof value === "string") {
    const stats = (from.pcStats ?? draft.pcStats) as typeof draft.pcStats;
    return formatSimple(
      (Object.hasOwn(stats, value) && stats[value].name) || value,
    );
  }
  if (setting === "useLethalityAndAutofire") {
    return (
      <Translate>
        {
          autofireLabels[
            getAutofireRules({
              useDamageApplication: true,
              useLethalityAndAutofire: from.useLethalityAndAutofire === true,
              useMarginAutofire: from.useMarginAutofire === true,
            })
          ]
        }
      </Translate>
    );
  }
  if (setting === "zeroRatedTests" || setting === "zeroRatedAttacks") {
    return (
      <ZeroRatedValue
        setting={setting}
        value={value as ZeroRatedRules}
        columns={columns}
      />
    );
  }
  const choice = choiceLabels[setting]?.[String(value)];
  if (choice) return <Translate>{choice}</Translate>;
  if (typeof value === "object" && value !== null) {
    return <ListValue setting={setting} value={value} base={base[setting]} />;
  }
  return value === "" ? (
    <span className={mutedText()}>{formatSimple(value)}</span>
  ) : (
    formatSimple(value)
  );
};

SettingValue.displayName = "SettingValue";
