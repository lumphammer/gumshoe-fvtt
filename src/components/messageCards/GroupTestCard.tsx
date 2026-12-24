import { useState } from "react";

import * as constants from "../../constants";
import { getTranslated } from "../../functions/getTranslated";
import { systemLogger } from "../../functions/utilities";
import { useActorByUuid } from "../../hooks/useActorByUuid";
import { useActorSnapshot } from "../../hooks/useActorSnapshot";
import { useSnapshot, useSnapshotSelector } from "../../hooks/useSnapshot";
import { useActorListSnapshot } from "../../hooks/useActorsSnapshot";
import { useUserTargets } from "../../hooks/useUserTargets";
import { assertGame } from "../../functions/isGame";
import { InvestigatorActor } from "../../module/actors/InvestigatorActor";
import { getCrisisTeammateCandidatesIn } from "../../module/bonds/crisis";
import {
  askForGroupTest,
  canActOnGroupTest,
  canLeadGroupTest,
  canBeOnGroupTest,
  warnGroupTestFailed,
} from "../../module/groupTests/groupTests";
import type { GroupTestMessage } from "../../module/groupTests/GroupTestMessageModel";
import type { GroupTestRequest, Helper } from "../../module/groupTests/rules";
import {
  canPay,
  cantPayPenalty,
  getAssistance,
  joiningCost,
  minAssist,
} from "../../module/groupTests/rules";
import type { AbilityItem } from "../../module/items/exports";
import { findGeneralAbilityIn } from "../../module/items/findGeneralAbility";
import { canUser } from "../../module/permissions";
import { getWorldActorsStore } from "../../module/snapshots/documentStores";
import { getHasActiveGMStore } from "../../module/snapshots/gameStores";
import { css } from "../../styled-system/css";
import { AbilityRollPanel } from "../characters/AbilityRollPanel";
import { RollPopover } from "../characters/RollPopover";
import { clickable } from "../clickable";
import { Translate } from "../Translate";
import { CardFrame } from "./CardFrame";
import { useAbilityCardHeader } from "./useAbilityCardHeader";

const columnClass = css({
  display: "flex",
  flexDirection: "column",
  gap: "0.25em",
  marginTop: "0.3em",
});

const helperText: Record<Helper["kind"], string> = {
  paid: "HelperPaid",
  unpaid: "HelperUnpaid",
  assist: "HelperAssists",
};

type JoinFormProps = {
  /** whose player this is, and hasn't joined: at least one */
  candidates: readonly { uuid: string; name: string }[];
  abilityName: string;
  busy: boolean;
  onJoin: (actorUuid: string, assist: number | null) => void;
};

/** Coming along, or assisting */
const JoinForm = ({ candidates, abilityName, busy, onJoin }: JoinFormProps) => {
  const [pickedUuid, setPickedUuid] = useState<string | null>(null);
  const [pickedAssist, setPickedAssist] = useState(minAssist);
  const picked =
    candidates.find(({ uuid }) => uuid === pickedUuid) ?? candidates[0];
  const actor = useActorByUuid(picked.uuid);
  const ability = useActorSnapshot(actor, (snapshot) => {
    const found = findGeneralAbilityIn(snapshot?.items ?? [], abilityName);
    return found === undefined
      ? null
      : { pool: found.system.pool, rollPerPoint: found.system.rollPerPoint };
  });
  const pool = ability?.pool ?? 0;
  // they may have fewer now, or be someone else
  const assist = Math.min(pickedAssist, pool);

  return (
    <div className={columnClass} data-testid="group-test-join">
      {candidates.length === 1 ? (
        <b>{picked.name}</b>
      ) : (
        <select
          value={picked.uuid}
          aria-label={getTranslated("Who's joining?")}
          disabled={busy}
          onChange={(e) => setPickedUuid(e.currentTarget.value)}
          className={css({ width: "100%" })}
        >
          {candidates.map(({ uuid, name }) => (
            <option key={uuid} value={uuid}>
              {name}
            </option>
          ))}
        </select>
      )}
      <button
        type="button"
        disabled={busy}
        title={getTranslated("PiggybackHint")}
        onClick={() => onJoin(picked.uuid, null)}
      >
        {canPay(ability) ? (
          <Translate values={{ N: String(joiningCost) }}>
            PiggybackForN
          </Translate>
        ) : (
          <Translate values={{ N: String(cantPayPenalty) }}>
            PiggybackUnpaid
          </Translate>
        )}
      </button>
      {pool >= minAssist && (
        <div
          className={css({
            display: "flex",
            gap: "0.25em",
            alignItems: "center",
          })}
        >
          <select
            value={assist}
            aria-label={getTranslated("Points to assist with")}
            disabled={busy}
            onChange={(e) => setPickedAssist(Number(e.currentTarget.value))}
            className={css({ width: "auto" })}
          >
            {Array.from(
              { length: pool - minAssist + 1 },
              (_, i) => i + minAssist,
            ).map((points) => (
              <option key={points} value={points}>
                {points}
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={busy}
            title={getTranslated("AssistHint")}
            onClick={() => onJoin(picked.uuid, assist)}
            className={css({ flex: "1" })}
          >
            <Translate
              values={{
                N: String(getAssistance(assist, ability?.rollPerPoint ?? 1)),
              }}
            >
              AssistForN
            </Translate>
          </button>
        </div>
      )}
    </div>
  );
};

const getActor = (uuid: string) => {
  const actor = fromUuidSync(uuid);
  return actor instanceof InvestigatorActor ? actor : null;
};

/**
 * Which of these actors this user owns (and can be on this card, if there is
 * one), following that changing. The actors are looked up on every render, so
 * this isn't compiled.
 */
function useOwnedUuids(
  uuids: readonly string[],
  message: GroupTestMessage | null,
): string[] {
  "use no memo";
  const actors = uuids.map(getActor);
  return useActorListSnapshot(actors, () =>
    uuids.filter((_, i) => {
      const actor = actors[i];
      return (
        actor !== null &&
        canUser(actor, "OWNER") &&
        (message === null || canBeOnGroupTest(message, actor))
      );
    }),
  );
}

type GroupTestCardProps = {
  msg: GroupTestMessage;
  /** plain data, as it was when the card was rendered */
  group: GroupTestMessage["system"];
  /** undefined if it's gone */
  ability: AbilityItem | undefined;
};

/** Gathering people to make a test together: see `module/groupTests` */
export const GroupTestCard = ({ msg, group, ability }: GroupTestCardProps) => {
  const { header, openSheet } = useAbilityCardHeader(ability);
  // plain text if it's gone (Foundry gives every <a> a pointer)
  const AbilityName = openSheet ? "a" : "span";
  const hasActiveGM = useSnapshot(getHasActiveGMStore());
  const targets = useUserTargets();
  const { status, leaderUuid, leaderName, abilityName, helpers } = group;
  // whoever they've targeted (NPCs can join too), then the leader's party,
  // then every other PC
  const known = useSnapshotSelector(getWorldActorsStore(), (actors) => [
    ...getCrisisTeammateCandidatesIn(
      actors,
      actors.find(({ uuid }) => uuid === leaderUuid)?.id ?? "",
    ),
    ...actors
      .filter(({ type }) => type === constants.pc)
      .map(({ uuid, name }) => ({ uuid, name })),
  ]);
  const others = [
    ...targets.flatMap(({ actorUuid, name }) =>
      actorUuid === null ? [] : [{ uuid: actorUuid, name }],
    ),
    ...known,
  ].filter(
    ({ uuid }, i, all) =>
      uuid !== leaderUuid &&
      !helpers.some(({ actorUuid }) => actorUuid === uuid) &&
      all.findIndex((other) => other.uuid === uuid) === i,
  );
  const leader = useActorByUuid(leaderUuid);
  // who owns them can change, so what this user can do is worked out from
  // their snapshots
  const { canAct, canLead } = useActorSnapshot(leader, () => {
    assertGame(game);
    return {
      canAct: canActOnGroupTest(msg, hasActiveGM),
      canLead: canLeadGroupTest(game.user, msg),
    };
  });
  const removable = useOwnedUuids(
    helpers.map(({ actorUuid }) => actorUuid),
    null,
  );
  const joinable = useOwnedUuids(
    others.map(({ uuid }) => uuid),
    msg,
  );
  const candidates = others.filter(({ uuid }) => joinable.includes(uuid));
  const [busy, setBusy] = useState(false);

  const ask = (request: GroupTestRequest) => {
    setBusy(true);
    askForGroupTest(request)
      .catch((error: unknown) => {
        systemLogger.error("Failed to change a group test", error);
        warnGroupTestFailed();
      })
      .finally(() => setBusy(false));
  };
  const messageId = msg.id ?? "";
  const gathering = status === "gathering" && canAct;

  return (
    <CardFrame
      testId="group-test-card"
      imageUrl={header?.img ?? group.abilityImg}
      headline={
        <AbilityName {...clickable(openSheet)}>{abilityName}</AbilityName>
      }
    >
      <div>
        <Translate values={{ ActorName: leaderName }}>
          ActorNameIsLeading
        </Translate>
      </div>
      {helpers.map(({ actorUuid, name, kind, spend, toRoll }) => (
        <div
          key={actorUuid}
          data-testid="group-test-helper"
          className={css({
            display: "flex",
            gap: "0.25em",
            alignItems: "baseline",
          })}
        >
          <span className={css({ flex: "1" })}>
            <Translate
              values={{
                Name: name,
                Spend: String(spend),
                Bonus: String(toRoll),
                Penalty: String(cantPayPenalty),
              }}
            >
              {helperText[kind]}
            </Translate>
          </span>
          {gathering && (canLead || removable.includes(actorUuid)) && (
            <a
              {...clickable(() => {
                if (!busy) ask({ kind: "leave", messageId, actorUuid });
              })}
              aria-label={getTranslated("TakeNameOut", { Name: name })}
              title={getTranslated("TakeNameOut", { Name: name })}
            >
              <i className="fas fa-xmark" aria-hidden="true" />
            </a>
          )}
        </div>
      ))}
      {gathering && candidates.length > 0 && (
        <JoinForm
          candidates={candidates}
          abilityName={abilityName}
          busy={busy}
          onJoin={(actorUuid, assist) =>
            ask({ kind: "join", messageId, actorUuid, assist })
          }
        />
      )}
      {gathering && canLead && (
        <div className={columnClass}>
          {ability !== undefined && leader !== null && (
            <RollPopover
              trigger={
                <>
                  <i className="fas fa-dice" />{" "}
                  <Translate>Make the test</Translate>
                </>
              }
              triggerProps={{
                // Foundry's primary button
                className: `bright ${css({ width: "100%" })}`,
                disabled: busy,
              }}
              label={getTranslated("Make the test")}
              themeActor={leader}
            >
              {(close) => (
                <AbilityRollPanel
                  ability={ability}
                  onClose={close}
                  group={{ messageId, helpers }}
                />
              )}
            </RollPopover>
          )}
          <button
            type="button"
            disabled={busy}
            onClick={() => ask({ kind: "cancel", messageId })}
          >
            <i className="fas fa-ban" /> <Translate>Cancel test</Translate>
          </button>
        </div>
      )}
      {status === "cancelled" && (
        <div data-testid="group-test-cancelled">
          <Translate>Test cancelled</Translate>
        </div>
      )}
    </CardFrame>
  );
};

GroupTestCard.displayName = "GroupTestCard";
