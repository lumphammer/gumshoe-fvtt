import * as constants from "../constants";
import type {
  EditAbilityTestArgs,
  EditAttackArgs,
  EditPillarLossArgs,
  RequestGroupTestArgs,
  RequestHealingArgs,
  RequestTurnPassArgs,
  SystemSocketAction,
} from "../types";

export type SystemSocketActionHandlers = {
  requestNextTurn(requestingUserId: string): void;
  requestTurnPass(args: RequestTurnPassArgs, requestingUserId: string): void;
  editAttack(args: EditAttackArgs, requestingUserId: string): void;
  editAbilityTest(args: EditAbilityTestArgs, requestingUserId: string): void;
  requestHealing(args: RequestHealingArgs, requestingUserId: string): void;
  requestGroupTest(args: RequestGroupTestArgs, requestingUserId: string): void;
  editPillarLoss(args: EditPillarLossArgs, requestingUserId: string): void;
};

export function dispatchSystemSocketAction(
  action: SystemSocketAction,
  requestingUserId: string,
  handlers: SystemSocketActionHandlers,
): void {
  switch (action.type) {
    case "requestNextTurn":
      handlers.requestNextTurn(requestingUserId);
      break;
    case "requestTurnPass":
      handlers.requestTurnPass(
        { combatantId: action.combatantId },
        requestingUserId,
      );
      break;
    case "editAttack":
      handlers.editAttack(
        { messageId: action.messageId, edit: action.edit },
        requestingUserId,
      );
      break;
    case "requestHealing":
      handlers.requestHealing({ request: action.request }, requestingUserId);
      break;
    case "requestGroupTest":
      handlers.requestGroupTest({ request: action.request }, requestingUserId);
      break;
    case "editPillarLoss":
      handlers.editPillarLoss(
        { messageId: action.messageId, edit: action.edit },
        requestingUserId,
      );
      break;
    case "editAbilityTest":
      handlers.editAbilityTest(
        { messageId: action.messageId, edit: action.edit },
        requestingUserId,
      );
      break;
  }
}

export function dispatchSystemSocketActionToHooks(
  action: SystemSocketAction,
  requestingUserId: string,
): void {
  dispatchSystemSocketAction(action, requestingUserId, {
    requestNextTurn: (userId) => Hooks.call(constants.nextTurn, userId),
    requestTurnPass: (args, userId) =>
      Hooks.call(constants.requestTurnPass, args, userId),
    editAttack: (args, userId) =>
      Hooks.call(constants.editAttack, args, userId),
    editAbilityTest: (args, userId) =>
      Hooks.call(constants.editAbilityTest, args, userId),
    requestHealing: (args, userId) =>
      Hooks.call(constants.requestHealing, args, userId),
    requestGroupTest: (args, userId) =>
      Hooks.call(constants.requestGroupTest, args, userId),
    editPillarLoss: (args, userId) =>
      Hooks.call(constants.editPillarLoss, args, userId),
  });
}
