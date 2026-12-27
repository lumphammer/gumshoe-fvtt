import { createKeyedQueue } from "../../functions/createKeyedQueue";
import { getTranslated } from "../../functions/getTranslated";
import { assertGame } from "../../functions/isGame";
import { requestEditAttack } from "../../functions/utilities";
import { applyAttackDamageNow, canUserActOnAttack } from "./applyAttackDamage";
import {
  keepLoneShotDryTarget,
  removeTarget,
  replaceTarget,
  setSingleTarget,
  updateTargetInstances,
} from "./attackData";
import type { AttackEdit } from "./attackEdits";
import type { AttackData } from "./types";
import type { AttackMessage } from "./attackTargets";
import {
  addTargetsForTokens,
  changesSettledSharesLive,
  createAttackTarget,
  fillMissingDamageRolls,
  getAttackData,
  getTargetActor,
  isAttackMessage,
  moveDamageRollsLive,
  reshareDamageRolls,
  resolveTargetLive,
  setAttackData,
  showRolls,
} from "./attackTargets";
import { isMultiTargetAttack } from "./rules";
import { stayDownNow } from "./stayDown";
import { walkFireNow } from "./walkingFire";

function getToken(uuid: string): TokenDocument | null {
  const token = fromUuidSync(uuid);
  return token instanceof TokenDocument ? token : null;
}

/** Save an attack whose damage is shared out differently */
async function saveReshared(
  message: AttackMessage,
  attack: AttackData,
  user: User | null,
): Promise<void> {
  const reshared = await reshareDamageRolls(attack);
  await showRolls(reshared.rolls, user);
  await setAttackData(message, reshared.attack);
}

function withTargetUpdate(
  attack: AttackData,
  { targetId, update }: Extract<AttackEdit, { kind: "updateTarget" }>,
): AttackData {
  return {
    ...attack,
    targets: attack.targets.map((t) =>
      t.id === targetId ? { ...t, ...update } : t,
    ),
  };
}

async function performAttackEditNow(
  message: AttackMessage,
  edit: AttackEdit,
  user: User | null,
): Promise<void> {
  const latest = getAttackData(message);
  if (!latest) return;
  switch (edit.kind) {
    case "updateTarget": {
      // once damage has been applied, a target is settled
      const target = latest.targets.find((t) => t.id === edit.targetId);
      if (!target || target.applied !== null) return;
      const { instances } = edit.update;
      if (instances !== undefined) {
        const [first] = latest.targets;
        const updated = updateTargetInstances(
          latest,
          target.id,
          instances,
          resolveTargetLive(latest, first).bulletCount,
        );
        if (updated) await saveReshared(message, updated, user);
        return;
      }
      const updated = withTargetUpdate(latest, edit);
      if (changesSettledSharesLive(latest, updated)) return;
      await setAttackData(
        message,
        // if they can take less now, others can take more
        updated.marginAutofire ? moveDamageRollsLive(updated) : updated,
      );
      return;
    }
    case "removeTarget": {
      const target = latest.targets.find((t) => t.id === edit.targetId);
      // (it may have been applied since they asked)
      if (!target || target.applied !== null) return;
      if (latest.marginAutofire) {
        // the first target gets back what they took, so it can't be settled
        // already, and can only go itself when it's the last
        const [first, ...others] = latest.targets;
        if (
          first.applied !== null ||
          (target.id === first.id && others.length > 0)
        ) {
          return;
        }
        await saveReshared(message, removeTarget(latest, target.id), user);
        return;
      }
      await setAttackData(message, removeTarget(latest, target.id));
      return;
    }
    case "addTargets": {
      // (others have to be paid for: see `walkFire`)
      if (
        !isMultiTargetAttack(latest) ||
        latest.targets.some((t) => t.applied !== null)
      ) {
        return;
      }
      const tokens = edit.tokenUuids
        .map(getToken)
        .filter((token) => token !== null);
      const added = await addTargetsForTokens(
        keepLoneShotDryTarget(latest),
        tokens,
      );
      // nothing new (e.g. they were all targets already)
      if (added.attack.targets.length === latest.targets.length) return;
      await showRolls(added.rolls, user);
      await setAttackData(message, added.attack);
      return;
    }
    case "setTarget": {
      const token = getToken(edit.tokenUuid);
      if (
        !token ||
        isMultiTargetAttack(latest) ||
        latest.targets.length > 1 ||
        latest.targets.some(
          (t) => t.tokenUuid === token.uuid || t.applied !== null || t.walked,
        )
      ) {
        return;
      }
      // with the old one gone, which could have been a miss
      const replaced = setSingleTarget(latest, createAttackTarget(token));
      const filled = await fillMissingDamageRolls(
        replaced,
        replaced.targets[0],
      );
      await showRolls(filled.rolls, user);
      await setAttackData(message, replaceTarget(filled.attack, filled.target));
      return;
    }
    case "rollDamage": {
      const target = latest.targets.find((t) => t.id === edit.targetId);
      if (!target) return;
      const filled = await fillMissingDamageRolls(latest, target);
      await showRolls(filled.rolls, user);
      await setAttackData(message, replaceTarget(filled.attack, filled.target));
      return;
    }
    case "walkFire": {
      const token = getToken(edit.tokenUuid);
      if (!token) return;
      await walkFireNow(message, edit.payment, token, user);
      return;
    }
    case "stayDown":
      await stayDownNow(message, edit, user);
      return;
    case "applyDamage":
      await applyAttackDamageNow(message, edit.targetId, edit.undo);
      return;
  }
}

const runExclusive = createKeyedQueue();

/**
 * Make a change to an attack card, on this client. Changes to one card run one
 * at a time, each reading the card only once the one before has written it, so
 * none of them can overwrite another. That only holds if they all run on the
 * same client, so this should only be called on the active GM's client (or,
 * with no GM around, by the attacker: then nobody else is making changes).
 *
 * @param requestingUserId whose change it is, if not this user's
 */
export function performAttackEdit(
  message: AttackMessage,
  edit: AttackEdit,
  requestingUserId?: string,
): Promise<void> {
  assertGame(game);
  const user = requestingUserId
    ? (game.users.get(requestingUserId) ?? null)
    : game.user;
  return runExclusive(message.id ?? "", () =>
    performAttackEditNow(message, edit, user),
  );
}

/**
 * Make a change to an attack card: on this client if it's the active GM's,
 * otherwise by asking the GM's client to.
 *
 * @returns "requested" if the GM has been asked to do it, so the caller knows
 * the result will only show up when the message updates.
 */
export async function editAttack(
  message: ChatMessage,
  edit: AttackEdit,
): Promise<"done" | "requested" | "failed"> {
  assertGame(game);
  if (!isAttackMessage(message) || !canUserActOnAttack(game.user, message)) {
    return "failed";
  }
  // (checked again when it's made, but whoever's asking needs to know why)
  if (edit.kind === "updateTarget") {
    const attack = getAttackData(message);
    if (
      attack &&
      changesSettledSharesLive(attack, withTargetUpdate(attack, edit))
    ) {
      ui.notifications?.warn(getTranslated("UndoSharedDamageFirst"));
      return "failed";
    }
  }
  if (game.user.isActiveGM) {
    await performAttackEdit(message, edit);
    return "done";
  }
  if (game.users.activeGM) {
    requestEditAttack({ messageId: message.id ?? "", edit });
    return "requested";
  }
  // with no GM, we can still change our own card, but not someone else's
  // actor
  if (edit.kind === "applyDamage") {
    const target = getAttackData(message)?.targets.find(
      (t) => t.id === edit.targetId,
    );
    if (target && !getTargetActor(target)?.isOwner) {
      ui.notifications?.warn(getTranslated("NoGMToApplyDamage"));
      return "failed";
    }
  }
  if (!message.isOwner) return "failed";
  await performAttackEdit(message, edit);
  return "done";
}
