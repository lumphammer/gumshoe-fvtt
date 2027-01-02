import { signed } from "../../functions/signed";
import { useSettings } from "../../hooks/useSettings";
import { getDifficultyModifierName } from "../../module/abilityTests/difficultyModifierName";
import { fromStoredDifficultyModifier } from "../../module/abilityTests/outcome";
import type { ResistTestRecord } from "../../module/disorders/rules";
import { isResisted } from "../../module/disorders/rules";
import { css, cx } from "../../styled-system/css";
import { nativeStatus } from "../native/nativeStatus";
import { Translate } from "../Translate";
import { CardFrame } from "./CardFrame";
import { DieFace } from "./DiceTerms";

/**
 * A Stability test to resist a disorder (see `module/disorders`). It's all
 * settled when it's rolled, so it just shows the record.
 */
export const ResistTestCard = ({
  record,
  imageUrl,
}: {
  record: ResistTestRecord;
  imageUrl: string;
}) => {
  const resisted = isResisted(record);
  const spendTotal = record.total - record.die;
  const conditions = useSettings((s) =>
    record.conditions
      .flatMap((stored) => fromStoredDifficultyModifier(stored) ?? [])
      .map(
        (modifier) =>
          `${getDifficultyModifierName(modifier, s)} ${signed(modifier.amount)}`,
      )
      .join(", "),
  );

  return (
    <CardFrame
      testId="resist-test-card"
      imageUrl={imageUrl}
      headline={record.disorderName}
    >
      <div>
        <Translate values={{ AbilityName: record.stabilityName }}>
          AbilityNameTest
        </Translate>
        {": "}
        <DieFace value={record.die} />
        {spendTotal > 0 && ` + ${spendTotal}`}
        {" = "}
        <b>{record.total}</b>{" "}
        <Translate values={{ Difficulty: String(record.difficulty) }}>
          DifficultyN
        </Translate>
        {conditions !== "" && ` (${conditions})`}
      </div>
      {record.spends.length > 0 && (
        <div>
          <Translate>Spent</Translate>
          {": "}
          {record.spends
            .map(({ name, spend }) => `${name} ${spend}`)
            .join(", ")}
        </div>
      )}
      <div
        data-testid="resist-outcome"
        className={cx(
          nativeStatus({ tone: resisted ? "success" : "danger" }),
          css({ fontWeight: "bold", fontSize: "1.2em", margin: "0.25em 0" }),
        )}
      >
        <Translate>{resisted ? "Resisted" : "Not resisted"}</Translate>
      </div>
      {record.episode.trim() !== "" && (
        <div
          data-testid="resist-episode"
          className={css({
            overflowWrap: "anywhere",
            whiteSpace: "pre-line",
          })}
        >
          {record.episode}
        </div>
      )}
    </CardFrame>
  );
};

ResistTestCard.displayName = "ResistTestCard";
