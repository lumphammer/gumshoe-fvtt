// Foundry glue for healing someone by spending points (see `rules.ts`).
// Players can't usually change each other's characters, so the active GM's
// client does it: checks it, moves the points, and posts a card. With no GM
// around, the healer's own client does, if they can change the patient.

import { buildAbilityCardContent } from "../../functions/buildAbilityCardContent";
import { createKeyedQueue } from "../../functions/createKeyedQueue";
import { getTranslated } from "../../functions/getTranslated";
import { assertGame } from "../../functions/isGame";
import { requestHealing } from "../../functions/utilities";
import { settings } from "../../settings/settings";
import { getBelowZeroRuleIn, getDiesBelowZero } from "../attacks/belowZero";
import { findHealthAbility } from "../attacks/health";
import { getWoundState } from "../attacks/rules";
import { findGeneralAbility } from "../items/findGeneralAbility";
import type { GeneralAbilityItem } from "../items/generalAbility";
import { isGeneralAbilityItem } from "../items/generalAbility";
import type { HealingMessage } from "./HealingMessageModel";
import { isHealingMessage } from "./HealingMessageModel";
import type {
  HealingKind,
  HealingProblem,
  HealingRequest,
  HealingResult,
} from "./rules";
import { canHeal, resolveHealing } from "./rules";

const problemText: Record<HealingProblem, string> = {
  noPool: "HealingNoPool",
  cantSpend: "HealingCantSpend",
  cantHealSelf: "HealingCantHealSelf",
  dead: "HealingDead",
  seriouslyWounded: "HealingSeriouslyWounded",
  notSeriouslyWounded: "HealingNotSeriouslyWounded",
  full: "HealingFull",
};

/** Say why someone can't be healed */
export function describeHealingProblem(
  problem: HealingProblem,
  values: { AbilityName: string; PatientName: string; PoolName: string },
): string {
  return getTranslated(problemText[problem], values);
}

/** An actor's general ability of this name */
function findPool(
  actor: Actor | null,
  name: string,
): GeneralAbilityItem | undefined {
  const pool = findGeneralAbility(actor, name);
  return isGeneralAbilityItem(pool) ? pool : undefined;
}

function isHealthOf(actor: Actor | null, pool: GeneralAbilityItem): boolean {
  return actor !== null && findHealthAbility(actor)?.id === pool.id;
}

/** What spending on a patient would do now */
function resolveNow(
  ability: GeneralAbilityItem,
  patient: Actor | null,
  kind: HealingKind,
  spend: number,
): HealingResult {
  const config = ability.system.healing;
  const pool = findPool(patient, config.pool);
  return resolveHealing({
    config,
    kind,
    spend,
    healerPool: ability.system.pool,
    isSelf: patient !== null && patient.uuid === ability.actor?.uuid,
    patient:
      patient === null || pool === undefined
        ? null
        : {
            pool: pool.system.pool,
            rating: pool.system.rating,
            woundState: isHealthOf(patient, pool)
              ? getWoundState(
                  pool.system.pool,
                  getDiesBelowZero(
                    getBelowZeroRuleIn(patient),
                    settings.npcsDieBelowZero.get(),
                  ),
                )
              : null,
          },
  });
}

function getActor(uuid: string): Actor | null {
  const actor = fromUuidSync(uuid);
  return actor instanceof Actor ? actor : null;
}

const getName = (actor: Actor | null): string =>
  (actor?.isToken ? actor.token?.name : null) ?? actor?.name ?? "";

/** The bits of a batch's operations we look at. Preparing one can empty it. */
interface BatchOperation {
  action: "create" | "update";
  documentName: "Item" | "ChatMessage";
  updates?: object[];
  data?: object[];
  parent?: Actor | null;
  dryRun?: boolean;
  noHook?: boolean;
}

/** An update to an ability's pool, for a batch */
const poolUpdate = (
  ability: GeneralAbilityItem,
  pool: number,
): BatchOperation => ({
  action: "update",
  documentName: "Item",
  updates: [{ _id: ability.id, system: { pool } }],
  parent: ability.parent,
});

const modifyBatch = (operations: BatchOperation[]) =>
  foundry.documents.modifyBatch(
    operations as unknown as Parameters<
      typeof foundry.documents.modifyBatch
    >[0],
  );

/**
 * Make several changes in one request: they're all made, or none are, so
 * points can't be lost or doubled part-way.
 *
 * If a hook cancels one, Foundry quietly sends the rest, so there's a dry run
 * first: that runs the hooks, which leaves the operations as they'd be sent,
 * and empties any that aren't allowed. Then they're sent without running the
 * hooks again.
 */
async function changeTogether(operations: BatchOperation[]): Promise<void> {
  for (const operation of operations) operation.dryRun = true;
  await modifyBatch(operations);
  if (operations.some(({ updates, data }) => !(updates ?? data)?.length)) {
    throw new Error("One of the changes for healing was cancelled");
  }
  for (const operation of operations) {
    delete operation.dryRun;
    operation.noHook = true;
  }
  await modifyBatch(operations);
}

type HealRequest = Exclude<HealingRequest, { kind: "undo" }>;

/** Do what a user asked, or say in chat why it can't be done */
async function healNow(request: HealRequest, user: User): Promise<void> {
  assertGame(game);
  const { kind, abilityUuid, patientUuid, spend: asked, isPrivate } = request;
  const ability = fromUuidSync(abilityUuid);
  // it's the user's say-so that it's theirs
  if (
    !isGeneralAbilityItem(ability) ||
    ability.actor === null ||
    !ability.testUserPermission(user, "OWNER") ||
    !canHeal(ability.name, ability.system.healing)
  ) {
    return;
  }
  const patient = getActor(patientUuid);
  const poolName = ability.system.healing.pool;
  const pool = findPool(patient, poolName);
  const result = resolveNow(ability, patient, kind, asked);
  const before = pool?.system.pool ?? 0;
  const message = new ChatMessage.implementation({
    type: "healing",
    speaker: ChatMessage.getSpeaker({ actor: ability.actor as Actor.Stored }),
    // a bare marker for the card to render into
    content: buildAbilityCardContent({}),
    // a refusal is only the healer's business (and the GM's)
    whisper:
      isPrivate || result.problem !== null
        ? game.users
            .filter((other) => other.isGM || other.id === user.id)
            .map((other) => other.id)
        : [],
    system: {
      status: result.problem === null ? "done" : "refused",
      problem: result.problem,
      kind,
      abilityUuid: ability.uuid,
      abilityName: ability.name ?? "",
      abilityImg: ability.img ?? "",
      patientUuid,
      patientName: getName(patient),
      poolName,
      poolUuid: pool?.uuid ?? "",
      isHealth: pool !== undefined && isHealthOf(patient, pool),
      spend: result.problem === null ? result.spend : 0,
      restored:
        result.problem === null && kind === "heal"
          ? { before, after: before + result.restored }
          : null,
    },
  });
  // nothing's awaited between reading the pools and this
  await changeTogether([
    ...(result.problem === null
      ? [
          // (it can be set up to cost nothing to stabilise someone)
          ...(result.spend > 0
            ? [poolUpdate(ability, ability.system.pool - result.spend)]
            : []),
          ...(pool !== undefined && result.restored > 0
            ? [poolUpdate(pool, before + result.restored)]
            : []),
        ]
      : []),
    {
      action: "create",
      documentName: "ChatMessage",
      data: [message.toObject()],
    },
  ]);
}

/**
 * Whether a card's healing can be undone: only if a GM's client did it.
 * Anyone could have written (or changed) a player's card.
 */
export function canUndoHealing(message: HealingMessage): boolean {
  return message.system.status === "done" && (message.author?.isGM ?? false);
}

/** Put the points back where they came from */
async function undoNow(message: HealingMessage): Promise<void> {
  if (!canUndoHealing(message)) return;
  const { abilityUuid, poolUuid, spend, restored, patientName } =
    message.system;
  const ability = fromUuidSync(abilityUuid);
  const pool = restored === null ? null : fromUuidSync(poolUuid);
  if (
    !isGeneralAbilityItem(ability) ||
    (pool !== null && !isGeneralAbilityItem(pool)) ||
    (restored !== null && pool === null)
  ) {
    ui.notifications?.warn(
      getTranslated("HealingCantUndo", { PatientName: patientName }),
    );
    return;
  }
  await changeTogether([
    ...(spend > 0 ? [poolUpdate(ability, ability.system.pool + spend)] : []),
    ...(pool !== null && restored !== null
      ? [poolUpdate(pool, pool.system.pool + restored.before - restored.after)]
      : []),
    {
      action: "update",
      documentName: "ChatMessage",
      updates: [{ _id: message.id, system: { status: "undone" } }],
    },
  ]);
}

/** one at a time, so each sees what the one before did to the pools */
const runExclusive = createKeyedQueue();

/**
 * Do what a user asked, on this client. Only call this on the active GM's
 * client (or, with no GM around, for this user).
 */
export function performHealing(
  request: HealingRequest,
  user: User,
): Promise<void> {
  return runExclusive("healing", async () => {
    if (request.kind !== "undo") return healNow(request, user);
    const message = game.messages?.get(request.messageId);
    if (user.isGM && message && isHealingMessage(message)) {
      await undoNow(message);
    }
  });
}

/** Do something on the active GM's client, or here if there isn't one */
async function askForHealing(request: HealingRequest): Promise<void> {
  assertGame(game);
  if (game.users.activeGM && !game.user.isActiveGM) {
    requestHealing({ request });
  } else {
    await performHealing(request, game.user);
  }
}

/**
 * Heal someone (or stabilise them, or restore their lucidity) with an ability
 * set up for it. Resolves to whether it was asked for: a card says how it
 * went.
 */
export async function healPatient(
  ability: GeneralAbilityItem,
  {
    patientUuid,
    kind,
    spend,
  }: { patientUuid: string; kind: HealingKind; spend: number },
): Promise<boolean> {
  assertGame(game);
  const config = ability.system.healing;
  const { uuid: abilityUuid } = ability;
  if (
    ability.actor === null ||
    abilityUuid === null ||
    !canHeal(ability.name, config)
  ) {
    return false;
  }
  const patient = getActor(patientUuid);
  // it's checked again when it's done, but this saves asking
  const { problem } = resolveNow(ability, patient, kind, spend);
  if (problem !== null) {
    ui.notifications?.warn(
      describeHealingProblem(problem, {
        AbilityName: ability.name ?? "",
        PatientName: getName(patient),
        PoolName: config.pool,
      }),
    );
    return false;
  }
  if (!game.users.activeGM && !patient?.isOwner) {
    ui.notifications?.warn(
      getTranslated("NoGMToHeal", { PatientName: getName(patient) }),
    );
    return false;
  }
  const mode = game.settings.get("core", "messageMode") as ChatMessage.Mode;
  await askForHealing({
    kind,
    abilityUuid,
    patientUuid,
    spend,
    isPrivate: mode !== "public" && mode !== "ic",
  });
  return true;
}

/** Undo a card's healing. Only the GM can. */
export async function undoHealing(message: HealingMessage): Promise<void> {
  if (!game.user?.isGM || message.id === null || !canUndoHealing(message)) {
    return;
  }
  await askForHealing({ kind: "undo", messageId: message.id });
}
