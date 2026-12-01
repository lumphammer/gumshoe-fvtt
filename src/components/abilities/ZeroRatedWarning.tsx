import { getTranslated } from "../../functions/getTranslated";
import { signed } from "../../functions/signed";
import type {
  ZeroRatedRules,
  ZeroRatedUse,
} from "../../module/zeroRated/rules";
import { Callout } from "../Callout";
import { Translate } from "../Translate";

/**
 * What using a zero-rated ability will cost, before the roll: "Zero-rated:
 * Difficulty +2, a roll of 1 is a damaging failure"
 */
export const ZeroRatedWarning = ({
  rules,
  use,
}: {
  rules: ZeroRatedRules;
  use: ZeroRatedUse;
}) => {
  const penalties = [
    rules.difficultyModifier !== 0 &&
      getTranslated(
        use === "test" ? "ZeroRatedDifficultyN" : "ZeroRatedHitThresholdN",
        { N: signed(rules.difficultyModifier) },
      ),
    use === "attack" &&
      rules.damageModifier !== 0 &&
      getTranslated("ZeroRatedDamageN", { N: signed(rules.damageModifier) }),
    rules.oneIsDamagingFailure && getTranslated("OneIsADamagingFailure"),
  ].filter((penalty) => penalty !== false);
  return (
    <div data-testid="zero-rated-warning">
      <Callout tone="warning">
        <b>
          <Translate>Zero-rated</Translate>
        </b>
        {": "}
        {penalties.join(", ")}
      </Callout>
    </div>
  );
};
