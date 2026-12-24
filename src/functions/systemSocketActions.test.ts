import { expect, it, vi } from "vitest";

import { isSystemSocketAction } from "../typeAssertions";
import { canUserRequestCombatAction } from "./canUserRequestCombatAction";
import { dispatchSystemSocketAction } from "./systemSocketActions";

it.each([
  null,
  {},
  { hook: "updateActor", payload: [] },
  { type: "updateActor" },
  { type: "requestNextTurn", payload: [] },
  { type: "requestTurnPass" },
  { type: "requestTurnPass", combatantId: "" },
  { type: "requestTurnPass", combatantId: 42 },
  { type: "requestTurnPass", combatantId: "abc", extra: true },
  // the old form, before every change went through editAttack
  { type: "applyAttackDamage", messageId: "m", targetId: "t", undo: false },
  { type: "editAttack", messageId: "m" },
  {
    type: "editAttack",
    messageId: "",
    edit: { kind: "removeTarget", targetId: "t" },
  },
  {
    type: "editAttack",
    messageId: "m",
    edit: { kind: "applyDamage", targetId: "t", undo: "no" },
  },
  {
    type: "editAttack",
    messageId: "m",
    edit: { kind: "removeTarget", targetId: "t" },
    damage: 99,
  },
  { type: "requestHealing" },
  { type: "requestHealing", request: { kind: "undo" } },
  { type: "requestGroupTest", request: { kind: "cancel" } },
  {
    type: "requestGroupTest",
    request: { kind: "join", messageId: "m", actorUuid: "a", assist: 1.5 },
  },
  {
    type: "requestGroupTest",
    request: { kind: "tested", messageId: "m", testId: "t", actorUuids: [1] },
  },
])("rejects an invalid system socket action: %j", (action) => {
  expect(isSystemSocketAction(action)).toBe(false);
});

it.each([
  { type: "requestNextTurn" },
  { type: "requestTurnPass", combatantId: "abc" },
  {
    type: "editAttack",
    messageId: "m",
    edit: { kind: "applyDamage", targetId: "t", undo: true },
  },
  { type: "requestHealing", request: { kind: "undo", messageId: "m" } },
  {
    type: "requestGroupTest",
    request: { kind: "start", abilityUuid: "a", isPrivate: false },
  },
  {
    type: "requestGroupTest",
    request: { kind: "join", messageId: "m", actorUuid: "a", assist: null },
  },
  {
    type: "requestGroupTest",
    request: { kind: "leave", messageId: "m", actorUuid: "a" },
  },
  {
    type: "requestGroupTest",
    request: { kind: "tested", messageId: "m", testId: "t", actorUuids: [] },
  },
])("accepts the system socket action: %j", (action) => {
  expect(isSystemSocketAction(action)).toBe(true);
});

it("dispatches only the requested command with the authenticated user ID", () => {
  const handlers = {
    requestNextTurn: vi.fn(),
    requestTurnPass: vi.fn(),
    editAttack: vi.fn(),
    editAbilityTest: vi.fn(),
    requestHealing: vi.fn(),
    requestGroupTest: vi.fn(),
    editPillarLoss: vi.fn(),
  };

  dispatchSystemSocketAction(
    { type: "requestTurnPass", combatantId: "combatant-id" },
    "user-id",
    handlers,
  );

  expect(handlers.requestTurnPass).toHaveBeenCalledWith(
    { combatantId: "combatant-id" },
    "user-id",
  );
  expect(handlers.requestNextTurn).not.toHaveBeenCalled();
});

it("dispatches an attack edit without extra properties", () => {
  const handlers = {
    requestNextTurn: vi.fn(),
    requestTurnPass: vi.fn(),
    editAttack: vi.fn(),
    editAbilityTest: vi.fn(),
    requestHealing: vi.fn(),
    requestGroupTest: vi.fn(),
    editPillarLoss: vi.fn(),
  };
  const edit = {
    kind: "applyDamage" as const,
    targetId: "target-id",
    undo: false,
  };

  dispatchSystemSocketAction(
    { type: "editAttack", messageId: "message-id", edit },
    "user-id",
    handlers,
  );

  expect(handlers.editAttack).toHaveBeenCalledWith(
    { messageId: "message-id", edit },
    "user-id",
  );
  expect(handlers.requestTurnPass).not.toHaveBeenCalled();
});

it("allows a GM to request a combat action", () => {
  expect(canUserRequestCombatAction({ id: "gm", isGM: true }, undefined)).toBe(
    true,
  );
});

it("allows a player to act for a combatant they control", () => {
  expect(
    canUserRequestCombatAction(
      { id: "owner", isGM: false },
      { players: [{ id: "owner" }] },
    ),
  ).toBe(true);
});

it("rejects a player who does not control the combatant", () => {
  expect(
    canUserRequestCombatAction(
      { id: "attacker", isGM: false },
      { players: [{ id: "owner" }] },
    ),
  ).toBe(false);
});

it("rejects an unknown combatant for a player", () => {
  expect(canUserRequestCombatAction({ id: "player", isGM: false }, null)).toBe(
    false,
  );
});

it("accepts a well-formed loss card edit, and nothing else", () => {
  expect(
    isSystemSocketAction({
      type: "editPillarLoss",
      messageId: "message-id",
      edit: { kind: "lose", pillarId: "item-id", smashed: true },
    }),
  ).toBe(true);
  expect(
    isSystemSocketAction({
      type: "editPillarLoss",
      messageId: "",
      edit: { kind: "testMade" },
    }),
  ).toBe(false);
  expect(
    isSystemSocketAction({
      type: "editPillarLoss",
      messageId: "message-id",
      edit: { kind: "lose", pillarId: "item-id" },
    }),
  ).toBe(false);
});
