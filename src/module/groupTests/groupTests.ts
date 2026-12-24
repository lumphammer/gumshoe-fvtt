// Foundry glue for tests made together (see `rules.ts`). Players can't change
// a card someone else posted, so the active GM's client does everything, one
// thing at a time. With no GM around, whoever can update the card does.

import { buildAbilityCardContent } from "../../functions/buildAbilityCardContent";
import type { BatchOperation } from "../../functions/changeTogether";
import { changeTogether, poolUpdate } from "../../functions/changeTogether";
import { createKeyedQueue } from "../../functions/createKeyedQueue";
import { getTranslated } from "../../functions/getTranslated";
import { assertGame } from "../../functions/isGame";
import { requestGroupTest } from "../../functions/utilities";
import { isAbilityTestMessage } from "../abilityTests/AbilityTestMessageModel";
import { findGeneralAbility } from "../items/findGeneralAbility";
import { isGeneralAbilityItem } from "../items/generalAbility";
import type { GroupTestMessage } from "./GroupTestMessageModel";
import { isGroupTestMessage } from "./GroupTestMessageModel";
import type { GroupTestRequest, Helper } from "./rules";
import { resolveJoin } from "./rules";

function getActor(uuid: string): Actor | null {
  const actor = fromUuidSync(uuid);
  return actor instanceof Actor ? actor : null;
}

const getName = (actor: Actor): string =>
  (actor.isToken ? actor.token?.name : null) ?? actor.name ?? "";

const isOwnedBy = (uuid: string, user: User): boolean =>
  getActor(uuid)?.testUserPermission(user, "OWNER") ?? false;

/** Whether this user plays the leader, who can test, or call it off */
export function canLeadGroupTest(user: User, message: GroupTestMessage) {
  return user.isGM || isOwnedBy(message.system.leaderUuid, user);
}

/** Whether this user can take someone out: their own player, or the leader's */
export function canRemoveHelper(
  user: User,
  message: GroupTestMessage,
  actorUuid: string,
): boolean {
  return canLeadGroupTest(user, message) || isOwnedBy(actorUuid, user);
}

/** Whether what this user asks for can be done now: see the top */
export function canActOnGroupTest(
  message: GroupTestMessage,
  hasActiveGM: boolean,
): boolean {
  assertGame(game);
  return hasActiveGM || message.canUserModify(game.user, "update");
}

export function getGroupTest(messageId: string): GroupTestMessage | null {
  const message = game.messages?.get(messageId);
  return message && isGroupTestMessage(message) ? message : null;
}

const messageUpdate = (
  message: GroupTestMessage,
  system: object,
): BatchOperation => ({
  action: "update",
  documentName: "ChatMessage",
  updates: [{ _id: message.id, system }],
});

/**
 * Give helpers back what they paid. A player's own card is only their say-so,
 * so it can only give points to characters they could change themselves.
 */
function getRefunds(
  message: GroupTestMessage,
  helpers: readonly Helper[],
): BatchOperation[] {
  const { author } = message;
  return helpers.flatMap(({ abilityUuid, spend }) => {
    const ability = spend > 0 ? fromUuidSync(abilityUuid) : null;
    return isGeneralAbilityItem(ability) &&
      // (an unlinked token's leads to the base actor's once it's linked)
      ability.uuid === abilityUuid &&
      author &&
      ability.testUserPermission(author, "OWNER")
      ? [poolUpdate(ability, ability.system.pool + spend)]
      : [];
  });
}

type RequestOf<K extends GroupTestRequest["kind"]> = Extract<
  GroupTestRequest,
  { kind: K }
>;

async function startNow(
  { abilityUuid, isPrivate }: RequestOf<"start">,
  user: User,
): Promise<void> {
  assertGame(game);
  const ability = fromUuidSync(abilityUuid);
  if (
    !isGeneralAbilityItem(ability) ||
    ability.actor === null ||
    !ability.testUserPermission(user, "OWNER")
  ) {
    return;
  }
  const leader = ability.actor;
  await ChatMessage.implementation.create({
    type: "groupTest",
    speaker: ChatMessage.getSpeaker({ actor: leader as Actor.Stored }),
    // a bare marker for the card to render into
    content: buildAbilityCardContent({}),
    whisper: isPrivate
      ? game.users
          .filter((other) => other.isGM || other.id === user.id)
          .map((other) => other.id)
      : [],
    system: {
      leaderUuid: leader.uuid ?? "",
      leaderName: getName(leader),
      abilityUuid: ability.uuid ?? "",
      abilityName: ability.name ?? "",
      abilityImg: ability.img ?? "",
    },
  });
}

async function joinNow(
  message: GroupTestMessage,
  { actorUuid, assist }: RequestOf<"join">,
  user: User,
): Promise<void> {
  const { helpers, leaderUuid, abilityName } = message.system;
  const actor = getActor(actorUuid);
  if (
    actor === null ||
    !actor.testUserPermission(user, "OWNER") ||
    actorUuid === leaderUuid ||
    helpers.some((helper) => helper.actorUuid === actorUuid)
  ) {
    return;
  }
  const found = findGeneralAbility(actor, abilityName);
  const ability = isGeneralAbilityItem(found) ? found : null;
  const helper = resolveJoin(
    { actorUuid, name: getName(actor) },
    ability && {
      uuid: ability.uuid ?? "",
      pool: ability.system.pool,
      rollPerPoint: ability.system.rollPerPoint,
    },
    assist,
  );
  // (they've spent it since)
  if (helper === null) return;
  // nothing's awaited between reading the pool and this
  await changeTogether([
    ...(ability !== null && helper.spend > 0
      ? [poolUpdate(ability, ability.system.pool - helper.spend)]
      : []),
    messageUpdate(message, { helpers: [...helpers, helper] }),
  ]);
}

/** Change a card which is still gathering, if this user may */
async function changeNow(
  message: GroupTestMessage,
  request: Exclude<GroupTestRequest, { kind: "start" }>,
  user: User,
): Promise<void> {
  if (message.system.status !== "gathering") return;
  const { helpers } = message.system;
  switch (request.kind) {
    case "join":
      await joinNow(message, request, user);
      return;
    case "leave": {
      const leaving = helpers.filter(
        ({ actorUuid }) => actorUuid === request.actorUuid,
      );
      if (
        leaving.length === 0 ||
        !canRemoveHelper(user, message, request.actorUuid)
      ) {
        return;
      }
      await changeTogether([
        ...getRefunds(message, leaving),
        messageUpdate(message, {
          helpers: helpers.filter((helper) => !leaving.includes(helper)),
        }),
      ]);
      return;
    }
    case "cancel":
      if (!canLeadGroupTest(user, message)) return;
      await changeTogether([
        ...getRefunds(message, helpers),
        messageUpdate(message, { status: "cancelled" }),
      ]);
      return;
    case "tested": {
      if (!canLeadGroupTest(user, message)) return;
      const test = game.messages?.get(request.testId);
      // its request for a Difficulty has been withdrawn already
      if (
        test &&
        isAbilityTestMessage(test) &&
        test.system.status === "cancelled"
      ) {
        return;
      }
      // anyone who joined too late to count gets their points back
      const late = helpers.filter(
        ({ actorUuid }) => !request.actorUuids.includes(actorUuid),
      );
      await changeTogether([
        ...getRefunds(message, late),
        messageUpdate(message, {
          status: "tested",
          testId: request.testId,
          helpers: helpers.filter((helper) => !late.includes(helper)),
        }),
      ]);
    }
  }
}

/** one at a time, so each sees what the one before did to the pools */
const runExclusive = createKeyedQueue();

/**
 * Do what a user asked, on this client. Only call this on the active GM's
 * client (or, with no GM around, for this user).
 */
export function performGroupTestRequest(
  request: GroupTestRequest,
  user: User,
): Promise<void> {
  return runExclusive("groupTest", async () => {
    if (request.kind === "start") return startNow(request, user);
    const message = getGroupTest(request.messageId);
    if (message !== null) await changeNow(message, request, user);
  });
}

/** Do something on the active GM's client, or here if there isn't one */
export async function askForGroupTest(
  request: GroupTestRequest,
): Promise<void> {
  assertGame(game);
  if (game.users.activeGM && !game.user.isActiveGM) {
    requestGroupTest({ request });
  } else {
    await performGroupTestRequest(request, game.user);
  }
}

/** Post a card for others to join a test led with this ability */
export async function startGroupTest(ability: Item): Promise<void> {
  assertGame(game);
  const mode = game.settings.get("core", "messageMode") as ChatMessage.Mode;
  await askForGroupTest({
    kind: "start",
    abilityUuid: ability.uuid ?? "",
    isPrivate: mode !== "public" && mode !== "ic",
  });
}

/**
 * A test's request for a Difficulty has been withdrawn: its group is back to
 * gathering, so they can test again. On whichever client withdrew it.
 */
export function reopenGroupTest(
  messageId: string,
  testId: string,
): Promise<void> {
  return runExclusive("groupTest", async () => {
    const message = getGroupTest(messageId);
    if (
      message?.system.status === "tested" &&
      message.system.testId === testId
    ) {
      await message.update({ system: { status: "gathering", testId: "" } });
    }
  });
}

/** Say that something didn't work */
export function warnGroupTestFailed(): void {
  ui.notifications?.error(getTranslated("GroupTestFailed"));
}
