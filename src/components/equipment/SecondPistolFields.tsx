import { getTranslated } from "../../functions/getTranslated";
import {
  twoPistolsCost,
  twoTargetsHitThresholdModifier,
} from "../../module/attacks/twoPistols";
import { signed } from "../../functions/signed";
import { css } from "../../styled-system/css";
import { CheckButtons } from "../inputs/CheckButtons";
import { GridField } from "../inputs/GridField";
import { Select } from "../inputs/Select";
import type { HarderTarget } from "./performTwoPistolAttack";
import type { WeaponRangeOption } from "./weaponRanges";
import { getRangeHover, getRangeOptions } from "./weaponRanges";

type SecondPistolFieldsProps = {
  pistols: readonly { _id: string | null; name: string }[];
  /** the chosen one, or null */
  pistolId: string | null;
  onPick: (id: string | null) => void;
  spend: number;
  onSpend: (spend: number) => void;
  spendOptions: { label: string; value: number; enabled: boolean }[];
  ranges: readonly WeaponRangeOption[];
  range: WeaponRangeOption | undefined;
  onRange: (name: string) => void;
  harderTarget: HarderTarget;
  onHarderTarget: (target: HarderTarget) => void;
  /**
   * who they'd be shooting at, or null if attacks don't use targets here, so
   * they have to say whether there are two
   */
  targetNames: readonly string[] | null;
};

/** A second pistol to fire along with this one, and how */
export const SecondPistolFields = ({
  pistols,
  pistolId,
  onPick,
  spend,
  onSpend,
  spendOptions,
  ranges,
  range,
  onRange,
  harderTarget,
  onHarderTarget,
  targetNames,
}: SecondPistolFieldsProps) => {
  const selectClass = css({ width: "100%" });
  const nameTarget = (label: string, index: number) =>
    targetNames === null
      ? getTranslated(label)
      : `${getTranslated(label)} (${targetNames[index]})`;
  return (
    <>
      <GridField
        label={getTranslated("SecondPistolCostsN", {
          N: String(twoPistolsCost),
        })}
        noTranslate
      >
        <Select
          value={pistolId ?? ""}
          onChange={(e) => onPick(e.currentTarget.value || null)}
          className={selectClass}
        >
          <option value="">{getTranslated("None")}</option>
          {pistols.map(({ _id, name }) => (
            <option key={_id} value={_id ?? ""}>
              {name}
            </option>
          ))}
        </Select>
      </GridField>
      {pistolId !== null && (
        <>
          <GridField label="Its spend" noLabel>
            <CheckButtons
              size={1}
              onChange={onSpend}
              selected={spend}
              options={spendOptions}
            />
          </GridField>
          {ranges.length === 1 && (
            <GridField label="Its range">{getRangeHover(ranges[0])}</GridField>
          )}
          {ranges.length > 1 && (
            <GridField label="Its range" noLabel>
              <CheckButtons
                size={1}
                onChange={(index) => onRange(ranges[index].name)}
                selected={range ? ranges.indexOf(range) : -1}
                options={getRangeOptions(ranges)}
              />
            </GridField>
          )}
          {(targetNames === null || targetNames.length > 1) && (
            <GridField
              label={getTranslated("HitThresholdNFor", {
                N: signed(twoTargetsHitThresholdModifier),
              })}
              noTranslate
            >
              <Select
                value={harderTarget}
                onChange={(e) =>
                  onHarderTarget(e.currentTarget.value as HarderTarget)
                }
                className={selectClass}
              >
                {targetNames === null && (
                  <option value="none">{getTranslated("Same target")}</option>
                )}
                <option value="first">{nameTarget("First target", 0)}</option>
                <option value="second">{nameTarget("Second target", 1)}</option>
              </Select>
            </GridField>
          )}
        </>
      )}
    </>
  );
};
