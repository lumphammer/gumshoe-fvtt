import { useId, useState } from "react";

import { getTranslated } from "../../functions/getTranslated";
import { signed } from "../../functions/signed";
import { systemLogger } from "../../functions/utilities";
import { useActorSnapshot } from "../../hooks/useActorSnapshot";
import { useSettings } from "../../hooks/useSettings";
import { formatPoolSpend } from "../../module/abilityTests/formatDraws";
import { canUser } from "../../module/permissions";
import type { RevelationMessage } from "../../module/revelations/RevelationMessageModel";
import type { RevelationRuling } from "../../module/revelations/revelations";
import {
  applyRevelation,
  canRuleOnRevelation,
  undoRevelation,
  warnRevelationFailed,
} from "../../module/revelations/revelations";
import { css } from "../../styled-system/css";
import { nativeStatus } from "../native/nativeStatus";
import { Translate } from "../Translate";
import { CardFrame } from "./CardFrame";

const noLoss = { name: "", stability: 0, sanity: 0 };

type RulingFormProps = {
  busy: boolean;
  onApply: (ruling: RevelationRuling) => void;
};

/**
 * For the GM: what it revealed, from the settings' list, and what that costs,
 * which they can change (the book's figures are a guideline)
 */
const RulingForm = ({ busy, onApply }: RulingFormProps) => {
  const { losses, stabilityName, sanityName } = useSettings((s) => ({
    losses: s.revelationLosses,
    stabilityName: s.stabilityAbility,
    sanityName: s.sanityAbility,
  }));
  const id = useId();
  // its place in the list, or -1 for nothing worth losing anything over
  const [pickedIndex, setIndex] = useState(0);
  // (the settings may have changed since it was picked)
  const index = pickedIndex < losses.length ? pickedIndex : -1;
  const picked = losses[index] ?? noLoss;
  // until they're changed, the picked one's
  const [changed, setChanged] = useState<{
    stability?: number;
    sanity?: number;
  }>({});
  const fields = [
    { key: "stability" as const, name: stabilityName },
    { key: "sanity" as const, name: sanityName },
  ];
  const valueOf = (key: "stability" | "sanity") => changed[key] ?? picked[key];

  return (
    <div
      className={css({
        display: "flex",
        flexDirection: "column",
        gap: "0.3em",
        marginTop: "0.3em",
      })}
    >
      <label htmlFor={`${id}-revealed`}>
        <Translate>What did it reveal?</Translate>
      </label>
      <select
        id={`${id}-revealed`}
        className={css({ width: "100%" })}
        value={index}
        onChange={(e) => {
          setIndex(Number(e.currentTarget.value));
          setChanged({});
        }}
      >
        {losses.map(({ name }, i) => (
          <option key={i} value={i}>
            {name}
          </option>
        ))}
        <option value={-1}>{getTranslated("Nothing that costs them")}</option>
      </select>
      <div className={css({ display: "flex", gap: "0.5em" })}>
        {fields.map(({ key, name }) => (
          <label key={key} className={css({ flex: "1" })}>
            <Translate values={{ Name: name }}>NameLoss</Translate>
            <input
              type="number"
              min={0}
              step={1}
              className={css({ width: "100%" })}
              value={valueOf(key)}
              onChange={(e) => {
                const value = Math.floor(Number(e.currentTarget.value));
                setChanged({ ...changed, [key]: Math.max(0, value || 0) });
              }}
            />
          </label>
        ))}
      </div>
      <button
        type="button"
        disabled={busy}
        onClick={() =>
          onApply({
            revealed: picked.name,
            stability: valueOf("stability"),
            sanity: valueOf("sanity"),
          })
        }
      >
        <Translate>Apply</Translate>
      </button>
    </div>
  );
};

type RevelationCardProps = {
  msg: RevelationMessage;
  /** plain data, as it was when the card was rendered */
  revelation: RevelationMessage["system"];
  /** null if they're gone */
  actor: Actor.Implementation | null;
};

/**
 * Someone using an ability like Cthulhu Mythos, for the GM to say what that
 * costs them: see `module/revelations`
 */
export const RevelationCard = ({
  msg,
  revelation,
  actor,
}: RevelationCardProps) => {
  const {
    status,
    actorName,
    img,
    abilityName,
    spend,
    pools,
    revealed,
    changes,
  } = revelation;
  // what the ability and any dedicated pools gave
  const totalSpend = pools.reduce((total, { spend }) => total + spend, spend);
  // how many points they have is theirs (and the GM's) to know
  const { canSeePoints, canRule } = useActorSnapshot(actor, (snapshot) => ({
    canSeePoints: snapshot !== null && canUser(actor, "OBSERVER"),
    canRule: snapshot !== null && canRuleOnRevelation(msg),
  }));
  const [busy, setBusy] = useState(false);

  const run = (change: Promise<void>) => {
    setBusy(true);
    change
      .catch((error: unknown) => {
        systemLogger.error("Failed to change a revelation", error);
        warnRevelationFailed();
      })
      .finally(() => setBusy(false));
  };

  // Sanity's pool only follows its rating down, which goes without saying
  const shown = changes.filter(
    ({ id, field }, i) =>
      field === "rating" ||
      !changes.slice(0, i).some((other) => other.id === id),
  );

  return (
    <CardFrame testId="revelation-card" imageUrl={img} headline={actorName}>
      <div>
        {totalSpend > 0 ? (
          <Translate
            values={{ AbilityName: abilityName, Points: String(totalSpend) }}
          >
            SpentPointsOfAbilityName
          </Translate>
        ) : (
          <Translate values={{ AbilityName: abilityName }}>
            UsedAbilityName
          </Translate>
        )}
      </div>
      {pools.map((pool, i) => (
        <div key={i} data-testid="pool-draw">
          {formatPoolSpend(pool)}
        </div>
      ))}
      {status === "waiting" &&
        (canRule ? (
          <RulingForm
            busy={busy}
            onApply={(ruling) => run(applyRevelation(msg, ruling))}
          />
        ) : (
          <i>
            <Translate>RevelationWaiting</Translate>
          </i>
        ))}
      {status === "done" && (
        <>
          {revealed && <div>{revealed}</div>}
          <div data-testid="revelation-losses">
            {shown.length === 0 && <Translate>Nothing lost</Translate>}
            {shown.map(({ id, name, field, before, after }) => (
              <div
                key={`${id}-${field}`}
                className={nativeStatus({ tone: "danger" })}
              >
                {name}
                {field === "rating" && (
                  <>
                    {" "}
                    <Translate>rating</Translate>
                  </>
                )}{" "}
                {signed(after - before)}
                {canSeePoints && ` (${before} → ${after})`}
              </div>
            ))}
          </div>
          {canRule && (
            <button
              type="button"
              disabled={busy}
              onClick={() => run(undoRevelation(msg))}
              className={css({ marginTop: "0.3em" })}
            >
              <i className="fas fa-undo" /> <Translate>Undo</Translate>
            </button>
          )}
        </>
      )}
    </CardFrame>
  );
};

RevelationCard.displayName = "RevelationCard";
