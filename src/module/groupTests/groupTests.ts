// Foundry glue for tests made together (see `rules.ts`). Players can't change
// a card someone else posted, so the active GM's client does everything, one
// thing at a time. With no GM around, whoever can update the card does.

import { nanoid } from "nanoid";

import { buildAbilityCardContent } from "../../functions/buildAbilityCardContent";
import type { BatchOperation } from "../../functions/changeTogether";
import { changeTogether, poolUpdate } from "../../functions/changeTogether";
import { createKeyedQueue } from "../../functions/createKeyedQueue";
import { getTranslated } from "../../functions/getTranslated";
import { assertGame } from "../../functions/isGame";
import { requestGroupTest } from "../../functions/utilities";
import type { AbilityTestMessage } from "../abilityTests/AbilityTestMessageModel";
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

/** Whether this user can see a card (it may be private) */
const canSee = (user: User, message: ChatMessage): boolean =>
  user.isGM ||
  message.whisper.length === 0 ||
  message.author?.id === user.id ||
  message.whisper.some((id) => String(id) === user.id);

/**
 * Whether this character can be on the card. A player's own card (from when
 * there was no GM around) is only their say-so, so it can only take points
 * from, and give them back to, characters they could change themselves.
 */
export function canBeOnGroupTest(
  message: GroupTestMessage,
  actor: Actor,
): boolean {
  const { author } = message;
  return (
    author !== null &&
    (author.isGM || actor.testUserPermission(author, "OWNER"))
  );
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

/** Give helpers back what they paid */
function getRefunds(
  message: GroupTestMessage,
  helpers: readonly Helper[],
): BatchOperation[] {
  return helpers.flatMap(({ abilityUuid, spend }) => {
    const ability = spend > 0 ? fromUuidSync(abilityUuid) : null;
    return isGeneralAbilityItem(ability) &&
      // (an unlinked token's leads to the base actor's once it's linked)
      ability.uuid === abilityUuid &&
      ability.actor !== null &&
      canBeOnGroupTest(message, ability.actor)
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
  { actorUuid: askedUuid, assist }: RequestOf<"join">,
  user: User,
): Promise<void> {
  const { helpers, leaderUuid, abilityName } = message.system;
  const actor = getActor(askedUuid);
  // its own: a linked token's leads to the world's actor
  const actorUuid = actor?.uuid ?? "";
  if (
    actor === null ||
    !actor.testUserPermission(user, "OWNER") ||
    !canBeOnGroupTest(message, actor) ||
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

const gatheringAgain = {
  status: "gathering" as const,
  claimId: "",
  claimUserId: "",
  testId: "",
};

/** Change a card, if this user may, and it's not too late */
async function changeNow(
  message: GroupTestMessage,
  request: Exclude<GroupTestRequest, { kind: "start" }>,
  user: User,
): Promise<void> {
  const { status, helpers } = message.system;
  if (!canSee(user, message)) return;
  if (request.kind === "release") {
    assertGame(game);
    if (
      status === "testing" &&
      // (if the GM's left meanwhile, it waits for one: `settleAllGroupTests`)
      message.canUserModify(game.user, "update") &&
      message.system.claimId === request.claimId &&
      message.system.claimUserId === user.id
    ) {
      await message.update({ system: gatheringAgain });
    }
    return;
  }
  if (status !== "gathering") return;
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
    case "claim":
      if (!canLeadGroupTest(user, message)) return;
      await message.update({
        system: {
          status: "testing",
          claimId: request.claimId,
          claimUserId: user.id ?? "",
        },
      });
  }
}

/** the claims this client is testing with */
const claimsHere = new Set<string>();

/** The test that was made from a card, if there is one, and it stands */
function findTestOf(message: GroupTestMessage): AbilityTestMessage | undefined {
  const { abilityUuid, claimUserId } = message.system;
  return game.messages?.contents.find(
    (test): test is AbilityTestMessage & ChatMessage.Stored =>
      isAbilityTestMessage(test) &&
      test.system.groupTestId === message.id &&
      test.system.abilityUuid === abilityUuid &&
      test.system.status !== "cancelled" &&
      // whoever's making it, who was allowed to
      test.author?.id === claimUserId,
  );
}

/**
 * Bring a card into line with the test made from it. The test itself says
 * whether it's been made, so nobody's word is taken for it:
 *
 * - it's been made: this is over
 * - its request for a Difficulty was withdrawn: back to gathering
 * - whoever was making it has gone, without making it: the same. When a GM
 *   has just arrived, that's any claim, as its release may have been missed.
 */
async function settleNow(
  message: GroupTestMessage,
  isArriving: boolean,
): Promise<void> {
  assertGame(game);
  const { status, claimId, claimUserId, testId } = message.system;
  if (status === "testing") {
    const test = findTestOf(message);
    if (test) {
      await message.update({
        system: { status: "tested", testId: test.id ?? "" },
      });
      return;
    }
    const isStillHere =
      claimUserId === game.user.id
        ? claimsHere.has(claimId)
        : !isArriving && game.users.get(claimUserId)?.active;
    if (!isStillHere) await message.update({ system: gatheringAgain });
  } else if (status === "tested") {
    const test = game.messages.get(testId);
    if (
      test &&
      isAbilityTestMessage(test) &&
      test.system.status === "cancelled"
    ) {
      await message.update({ system: gatheringAgain });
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
 * Bring a test's card into line with it (see `settleNow`), if this is the
 * client to do it: the active GM's, or with none, this user's own.
 */
export async function settleGroupTest(
  messageId: string,
  userId: string | null,
  isArriving = false,
): Promise<void> {
  assertGame(game);
  const { user, users } = game;
  if (!(users.activeGM ? user.isActiveGM : userId === user.id)) return;
  await runExclusive("groupTest", async () => {
    const message = getGroupTest(messageId);
    // (a GM's card has to wait for a GM: see `settleAllGroupTests`)
    if (message?.canUserModify(user, "update")) {
      await settleNow(message, isArriving);
    }
  });
}

/**
 * Settle everything that was interrupted: when a GM arrives, or someone who
 * may have been making a test leaves
 */
export async function settleAllGroupTests(isArriving: boolean): Promise<void> {
  assertGame(game);
  const { user } = game;
  for (const message of game.messages.contents) {
    if (
      isGroupTestMessage(message) &&
      (message.system.status === "testing" ||
        message.system.status === "tested")
    ) {
      await settleGroupTest(message.id ?? "", user.id, isArriving);
    }
  }
}

/** Say that something didn't work */
export function warnGroupTestFailed(): void {
  ui.notifications?.error(getTranslated("GroupTestFailed"));
}

/** how long to wait for the GM's client */
const claimTimeout = 10_000;

/** Wait for a card to be claimed: with this id, or by someone else */
function waitForClaim(messageId: string, claimId: string): Promise<boolean> {
  const isSettled = () =>
    (getGroupTest(messageId)?.system.status ?? "cancelled") !== "gathering";
  const isOurs = () => getGroupTest(messageId)?.system.claimId === claimId;
  if (isSettled()) return Promise.resolve(isOurs());
  return new Promise((resolve) => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const hook = Hooks.on("updateChatMessage", (message: ChatMessage) => {
      if (message.id !== messageId || !isSettled()) return;
      Hooks.off("updateChatMessage", hook);
      clearTimeout(timer);
      resolve(isOurs());
    });
    timer = setTimeout(() => {
      Hooks.off("updateChatMessage", hook);
      resolve(isOurs());
    }, claimTimeout);
  });
}

/**
 * Make a test for a group, with whoever's joined it. They're held to it while
 * it's made, so nobody's points can count twice, or be given back as well.
 * `makeTest` resolves to whether it was made.
 */
export async function testForGroup(
  messageId: string,
  ability: Item,
  makeTest: (helpers: readonly Helper[]) => Promise<boolean>,
): Promise<void> {
  const warnItsOver = () =>
    ui.notifications?.warn(getTranslated("GroupTestIsOver"));
  const before = getGroupTest(messageId);
  if (
    before?.system.status !== "gathering" ||
    before.system.abilityUuid !== ability.uuid
  ) {
    warnItsOver();
    return;
  }
  const claimId = nanoid();
  claimsHere.add(claimId);
  let made = false;
  try {
    await askForGroupTest({ kind: "claim", messageId, claimId });
    if (!(await waitForClaim(messageId, claimId))) {
      // (nobody answered, or someone else got it)
      if (getGroupTest(messageId)?.system.status === "gathering") {
        warnGroupTestFailed();
      } else {
        warnItsOver();
      }
      return;
    }
    made = await makeTest(getGroupTest(messageId)?.system.helpers ?? []);
  } finally {
    claimsHere.delete(claimId);
    // (once it's made, the card follows the test: see `settleNow`)
    if (!made) await askForGroupTest({ kind: "release", messageId, claimId });
  }
}
