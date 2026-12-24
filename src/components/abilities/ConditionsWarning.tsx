import { signed } from "../../functions/signed";
import { useSettings } from "../../hooks/useSettings";
import { getDifficultyModifierName } from "../../module/abilityTests/difficultyModifierName";
import type { DifficultyModifier } from "../../module/abilityTests/outcome";
import { getTestDifficulty } from "../../module/abilityTests/outcome";
import { Callout } from "../Callout";
import { GridFieldStacked } from "../inputs/GridFieldStacked";
import { Translate } from "../Translate";

const messages = {
  test: "ConditionsChangeDifficulty",
  /** the Difficulty is shown, with these in it (as with a Source, too) */
  trauma: "ConditionsAreInDifficulty",
  attack: "ConditionsChangeHitThreshold",
  spend: "ConditionsPreventSpends",
};

/**
 * What the character's condition (Shaken, Exhausted, Hurt) will do, before
 * the roll or spend, while they can still allow for it: "Difficulty +2
 * (Shaken, Hurt)". Nothing if they're fine. A row of an input grid.
 */
export const ConditionsWarning = ({
  modifiers,
  use,
}: {
  modifiers: readonly DifficultyModifier[];
  use: keyof typeof messages;
}) => {
  const names = useSettings((s) =>
    modifiers
      .map((modifier) => getDifficultyModifierName(modifier, s))
      .join(", "),
  );
  if (modifiers.length === 0) {
    return null;
  }
  return (
    <GridFieldStacked>
      <div data-testid="conditions-warning">
        <Callout tone="warning">
          <Translate
            values={{
              Modifier: signed(getTestDifficulty(0, modifiers)),
              Conditions: names,
            }}
          >
            {messages[use]}
          </Translate>
        </Callout>
      </div>
    </GridFieldStacked>
  );
};
