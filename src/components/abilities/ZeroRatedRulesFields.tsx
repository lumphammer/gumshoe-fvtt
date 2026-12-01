import type { ComponentType, ReactNode } from "react";

import type { ZeroRatedRules } from "../../module/zeroRated/rules";
import { AsyncNumberInput } from "../inputs/AsyncNumberInput";
import { GridField } from "../inputs/GridField";
import { Toggle } from "../inputs/Toggle";

/**
 * What the rules are for: the world's tests, the world's attacks, or an
 * ability's own (which cover both)
 */
type ZeroRatedRulesFor = "test" | "attack" | "ability";

const difficultyLabel: Record<ZeroRatedRulesFor, string> = {
  test: "Difficulty modifier",
  attack: "Hit Threshold modifier",
  ability: "Difficulty or Hit Threshold modifier",
};

const damageLabel: Record<ZeroRatedRulesFor, string | null> = {
  test: null,
  attack: "Damage modifier",
  ability: "Damage modifier on attacks",
};

interface ZeroRatedRulesFieldsProps {
  rules: Readonly<ZeroRatedRules>;
  /**
   * one rule changed: just that one, so a late save (a throttled number) can't
   * put back another that changed since
   */
  onChange: (patch: Partial<ZeroRatedRules>) => void | PromiseLike<unknown>;
  rulesFor: ZeroRatedRulesFor;
  /** the row to put each field in: `GridField`, or the settings' own */
  Field?: ComponentType<{ label: string; children: ReactNode }>;
}

/**
 * The rules for using a General ability at a rating of 0 (see
 * `zeroRated/rules.ts`), as rows of an `InputGrid`. The penalties only matter
 * if it can be used at all, so they're only shown then.
 */
export const ZeroRatedRulesFields = ({
  rules,
  onChange,
  rulesFor,
  Field = GridField,
}: ZeroRatedRulesFieldsProps) => {
  const set =
    <K extends keyof ZeroRatedRules>(key: K) =>
    (value: ZeroRatedRules[K]) =>
      onChange({ [key]: value });
  const damage = damageLabel[rulesFor];
  return (
    <>
      <Field label="Needs a rating to use?">
        <Toggle checked={rules.needsRating} onChange={set("needsRating")} />
      </Field>
      {!rules.needsRating && (
        <>
          <Field label={difficultyLabel[rulesFor]}>
            <AsyncNumberInput
              integer
              value={rules.difficultyModifier}
              onChange={set("difficultyModifier")}
            />
          </Field>
          <Field label="A roll of 1 is a damaging failure?">
            <Toggle
              checked={rules.oneIsDamagingFailure}
              onChange={set("oneIsDamagingFailure")}
            />
          </Field>
          {damage !== null && (
            <Field label={damage}>
              <AsyncNumberInput
                integer
                value={rules.damageModifier}
                onChange={set("damageModifier")}
              />
            </Field>
          )}
        </>
      )}
    </>
  );
};
