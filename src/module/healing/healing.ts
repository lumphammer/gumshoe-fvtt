// Foundry glue for healing someone by spending points (see `rules.ts`).
// Players can't usually change each other's characters, so the healer posts a
// card saying what they want to do, and the active GM's client does it: checks
// it, moves the points, and fills in the card. With no GM around, the healer's
// own client does, if they can change the patient.

import { buildAbilityCardContent } from "../../functions/buildAbilityCardContent";
import { createKeyedQueue } from "../../functions/createKeyedQueue";
import { getTranslated } from "../../functions/getTranslated";
import { assertGame } from "../../functions/isGame";
import { settings } from "../../settings/settings";
import { getBelowZeroRuleIn, getDiesBelowZero } from "../attacks/belowZero";
import { findHealthAbility } from "../attacks/health";
import { getWoundState } from "../attacks/rules";
import { findGeneralAbility } from "../items/findGeneralAbility";
import type { GeneralAbilityItem } from "../items/generalAbility";
import { isGeneralAbilityItem } from "../items/generalAbility";
import type { HealingMessage } from "./HealingMessageModel";
import type { HealingKind, HealingProblem, HealingResult } from "./rules";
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

/**
 * Heal someone (or stabilise them, or snap them back to lucidity) with an
 * ability set up for it. Resolves to whether it was asked for: the card says
 * how it went.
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
  if (ability.actor === null || !canHeal(ability.name, config)) return false;
  const patient = getActor(patientUuid);
  const patientName =
    (patient?.isToken ? patient.token?.name : null) ?? patient?.name ?? "";
  const { problem } = resolveNow(ability, patient, kind, spend);
  if (problem !== null) {
    ui.notifications?.warn(
      describeHealingProblem(problem, {
        AbilityName: ability.name ?? "",
        PatientName: patientName,
        PoolName: config.pool,
      }),
    );
    return false;
  }
  if (!game.users.activeGM && !patient?.isOwner) {
    ui.notifications?.warn(
      getTranslated("NoGMToHeal", { PatientName: patientName }),
    );
    return false;
  }
  const pool = findPool(patient, config.pool);
  const mode = game.settings.get("core", "messageMode") as ChatMessage.Mode;
  const message = new ChatMessage.implementation({
    type: "healing",
    speaker: ChatMessage.getSpeaker({ actor: ability.actor as Actor.Stored }),
    // a bare marker for the card to render into
    content: buildAbilityCardContent({}),
    system: {
      status: "pending",
      kind,
      abilityUuid: ability.uuid,
      abilityName: ability.name ?? "",
      abilityImg: ability.img ?? "",
      patientUuid,
      patientName,
      poolName: config.pool,
      isHealth: pool !== undefined && isHealthOf(patient, pool),
      spend: kind === "steady" ? config.steadyCost : spend,
    },
  });
  // the GM has to see it, to do it
  message.applyMode(mode === "blind" || mode === "self" ? "gm" : mode);
  await ChatMessage.implementation.create(message.toObject());
  return true;
}

/** one at a time, so each sees what the one before did to the pools */
const runExclusive = createKeyedQueue();

/**
 * The ability a card used, if whoever posted the card could have used it: the
 * card's their say-so
 */
function getHealingAbility(message: HealingMessage): GeneralAbilityItem | null {
  const ability = fromUuidSync(message.system.abilityUuid);
  const author = message.author;
  return isGeneralAbilityItem(ability) &&
    author &&
    ability.testUserPermission(author, "OWNER")
    ? ability
    : null;
}

async function addToPool(ability: GeneralAbilityItem, points: number) {
  await ability.update({ system: { pool: ability.system.pool + points } });
}

async function performHealingNow(message: HealingMessage): Promise<void> {
  if (message.system.status !== "pending") return;
  const { kind, patientUuid, spend: asked } = message.system;
  const ability = getHealingAbility(message);
  const patient = getActor(patientUuid);
  const result: HealingResult =
    ability !== null && canHeal(ability.name, ability.system.healing)
      ? resolveNow(ability, patient, kind, asked)
      : { problem: "cantSpend" };
  if (result.problem !== null || ability === null) {
    await message.update({
      system: { status: "refused", problem: result.problem ?? "cantSpend" },
    });
    return;
  }
  const { spend, restored } = result;
  const pool = findPool(patient, ability.system.healing.pool);
  const before = pool?.system.pool ?? 0;
  await addToPool(ability, -spend);
  try {
    if (pool !== undefined && restored > 0) await addToPool(pool, restored);
  } catch (error) {
    await addToPool(ability, spend);
    throw error;
  }
  await message.update({
    system: {
      status: "done",
      spend,
      restored: kind === "heal" ? { before, after: before + restored } : null,
    },
  });
}

/** Do what a new card asks, if it's this client's job */
export async function performHealing(message: HealingMessage): Promise<void> {
  assertGame(game);
  const isOurs = game.users.activeGM
    ? game.user.isActiveGM
    : message.author?.id === game.user.id;
  if (!isOurs) return;
  await runExclusive("healing", () => performHealingNow(message));
}

/** Put the points back where they came from. Only the GM can. */
export async function undoHealing(message: HealingMessage): Promise<void> {
  assertGame(game);
  if (!game.user.isGM) return;
  await runExclusive("healing", async () => {
    if (message.system.status !== "done") return;
    const { spend, restored, patientUuid, poolName } = message.system;
    // mark it first, so the points can't go back twice
    await message.update({ system: { status: "undone" } });
    const pool = findPool(getActor(patientUuid), poolName);
    if (pool !== undefined && restored !== null) {
      await addToPool(pool, restored.before - restored.after);
    }
    const ability = getHealingAbility(message);
    if (ability !== null) await addToPool(ability, spend);
  });
}
