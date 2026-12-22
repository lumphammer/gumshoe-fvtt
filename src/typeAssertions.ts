import { hasOwnProperty } from "./functions/utilities";
import { isAbilityTestEdit } from "./module/abilityTests/abilityTestEdits";
import { isAttackEdit } from "./module/attacks/attackEdits";
import { isHealingRequest } from "./module/healing/rules";
import { isDetailLossEdit } from "./module/pillars/detailLossEdits";
import type { EquipmentFieldType, SystemSocketAction } from "./types";

export function isSystemSocketAction(x: unknown): x is SystemSocketAction {
  if (x === null || Array.isArray(x) || typeof x !== "object") return false;
  if (!hasOwnProperty(x, "type") || typeof x["type"] !== "string") return false;

  if (x["type"] === "requestNextTurn") {
    return Object.keys(x).length === 1;
  }
  if (x["type"] === "requestTurnPass") {
    return (
      Object.keys(x).length === 2 &&
      hasOwnProperty(x, "combatantId") &&
      typeof x["combatantId"] === "string" &&
      x["combatantId"].length > 0
    );
  }
  if (x["type"] === "editAttack") {
    return (
      Object.keys(x).length === 3 &&
      hasOwnProperty(x, "messageId") &&
      typeof x["messageId"] === "string" &&
      x["messageId"].length > 0 &&
      hasOwnProperty(x, "edit") &&
      isAttackEdit(x["edit"])
    );
  }
  if (x["type"] === "editAbilityTest") {
    return (
      Object.keys(x).length === 3 &&
      hasOwnProperty(x, "messageId") &&
      typeof x["messageId"] === "string" &&
      x["messageId"].length > 0 &&
      hasOwnProperty(x, "edit") &&
      isAbilityTestEdit(x["edit"])
    );
  }
  if (x["type"] === "editDetailLoss") {
    return (
      Object.keys(x).length === 3 &&
      hasOwnProperty(x, "messageId") &&
      typeof x["messageId"] === "string" &&
      x["messageId"].length > 0 &&
      hasOwnProperty(x, "edit") &&
      isDetailLossEdit(x["edit"])
    );
  }
  if (x["type"] === "requestHealing") {
    return (
      Object.keys(x).length === 2 &&
      hasOwnProperty(x, "request") &&
      isHealingRequest(x["request"])
    );
  }
  return false;
}

export function isEquipmentFieldType(type: string): type is EquipmentFieldType {
  return type === "string" || type === "number" || type === "checkbox";
}

export function assertIsEquipmentFieldType(
  type: string,
): asserts type is EquipmentFieldType {
  if (!isEquipmentFieldType(type)) {
    throw new Error(`Invalid equipment field type: ${type}`);
  }
}
