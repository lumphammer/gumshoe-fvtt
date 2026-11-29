import { useSettings } from "../../hooks/useSettings";
import { getDifficultyModifierName } from "../../module/abilityTests/difficultyModifierName";
import type { CrisisRecord } from "../../module/bonds/crisis";
import { isBondBroken } from "../../module/bonds/rules";
import { nativeStatus } from "../native/nativeStatus";
import { Translate } from "../Translate";
import { DieFace } from "./DiceTerms";
import { css, cx } from "../../styled-system/css";

type TeamCrisisCardProps = {
  record: CrisisRecord;
  imageUrl: string | null;
};

const signed = (amount: number) => (amount < 0 ? `${amount}` : `+${amount}`);

const changeText: Record<CrisisRecord["changes"][number]["kind"], string> = {
  new: "New",
  reform: "Reformed",
  strengthen: "Strengthened",
};

/**
 * The chat card for the Stability test after a team crisis (Fall of DELTA
 * GREEN, p. 046). It's all settled when it's rolled, so it just shows the
 * record.
 */
export const TeamCrisisCard = ({ record, imageUrl }: TeamCrisisCardProps) => {
  const spendTotal = record.total - record.die;
  const modifierNames = useSettings((s) =>
    record.modifiers.map(
      (modifier) =>
        `${getDifficultyModifierName(modifier, s)} ${signed(modifier.amount)}`,
    ),
  );

  return (
    <div
      className={cx(
        "dice-roll",
        css({
          display: "grid",
          gridTemplateColumns: "max-content 1fr",
          gridTemplateAreas: '"image headline" "image body"',
          alignItems: "center",
        }),
      )}
      data-testid="team-crisis-card"
    >
      <div
        className={css({
          height: "4em",
          width: "4em",
          gridArea: "image",
          backgroundSize: "cover",
          backgroundRepeat: "no-repeat",
          backgroundPosition: "center",
          transform: "scale(0.9) rotate(-5deg)",
          boxShadow: "[0 0 0.5em black]",
          marginRight: "1em",
          alignSelf: "start",
        })}
        style={{ backgroundImage: imageUrl ? `url(${imageUrl})` : undefined }}
      />
      <b className={css({ gridArea: "headline" })}>
        <Translate>Team Crisis</Translate>
      </b>
      <div className={css({ gridArea: "body" })}>
        <div>
          <DieFace value={record.die} />
          {spendTotal > 0 && ` + ${spendTotal}`}
          {" = "}
          <b>{record.total}</b>{" "}
          <Translate values={{ Difficulty: String(record.difficulty) }}>
            DifficultyN
          </Translate>
          {/* what went into it */}
          {modifierNames.map((name, i) => (
            <span key={i} data-testid="difficulty-modifier">
              {` (${name})`}
            </span>
          ))}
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
          data-testid="crisis-outcome"
          className={cx(
            nativeStatus({
              tone: record.succeeded ? "success" : "danger",
            }),
            css({
              fontWeight: "bold",
              fontSize: "1.2em",
              margin: "0.25em 0",
            }),
          )}
        >
          <Translate>
            {record.succeeded ? "Unaffected" : "Bonds form"}
          </Translate>
        </div>
        {record.changes.map((change) => (
          <div key={change.name} data-testid="crisis-change">
            <Translate>{changeText[change.kind]}</Translate>
            {`: ${change.name} `}
            {change.before === null
              ? change.after
              : `${change.before} → ${change.after}`}
          </div>
        ))}
        {record.losses.map((loss) => (
          <div key={loss.name} data-testid="crisis-loss">
            <Translate>Lost</Translate>
            {`: ${loss.name} ${loss.before} → ${loss.after}`}
            {isBondBroken(loss.after) && !isBondBroken(loss.before) && (
              <>
                {" ("}
                <Translate>Broken</Translate>
                {")"}
              </>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};

TeamCrisisCard.displayName = "TeamCrisisCard";
