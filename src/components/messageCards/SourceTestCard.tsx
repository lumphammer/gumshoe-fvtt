import { isSuccessfulOutcome } from "../../module/abilityTests/outcome";
import type { SourceTestRecord } from "../../module/sources/rules";
import { css, cx } from "../../styled-system/css";
import { nativeStatus } from "../native/nativeStatus";
import { Translate } from "../Translate";
import { CardFrame } from "./CardFrame";
import { DieFace } from "./DiceTerms";

/**
 * A Stability test with a Source (see `module/sources`). It's all settled
 * when it's rolled, so it just shows the record.
 */
export const SourceTestCard = ({
  record,
  imageUrl,
}: {
  record: SourceTestRecord;
  imageUrl: string;
}) => {
  const succeeded = isSuccessfulOutcome(record.outcome);
  const spendTotal = record.total - record.die;

  return (
    <CardFrame
      testId="source-test-card"
      imageUrl={imageUrl}
      headline={
        <Translate values={{ Name: record.sourceName }}>TimeWithName</Translate>
      }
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
      </div>
      <div>
        <Translate>Spent</Translate>
        {": "}
        {record.spends.map(({ name, spend }) => `${name} ${spend}`).join(", ")}
      </div>
      <div
        data-testid="source-test-outcome"
        className={cx(
          nativeStatus({ tone: succeeded ? "success" : "danger" }),
          css({ fontWeight: "bold", fontSize: "1.2em", margin: "0.25em 0" }),
        )}
      >
        <Translate>{succeeded ? "Success" : "Failure"}</Translate>
      </div>
      <div data-testid="source-test-result">
        {succeeded ? (
          `${record.stabilityName} +${record.regained}`
        ) : (
          <Translate values={{ Name: record.sourceName }}>NameLost</Translate>
        )}
      </div>
    </CardFrame>
  );
};

SourceTestCard.displayName = "SourceTestCard";
