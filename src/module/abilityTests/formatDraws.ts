// Draws as text, for the cards and the Difficulty prompt

import { getTranslated } from "../../functions/getTranslated";
import type { AbilityDrawSummary } from "./draws";

/**
 * Points spent from the pool of the ability tested, e.g. "2", or
 * "2 (+2 per point)" if they don't add the usual 1 each
 */
export function formatSpend(spend: number, rollPerPoint: number): string {
  return spend > 0 && rollPerPoint !== 1
    ? `${spend} (${getTranslated("PlusNPerPoint", { N: String(rollPerPoint) })})`
    : String(spend);
}

/** e.g. "Psi: 2 to activate, +1" */
export function formatAbilityDraw({
  name,
  activation,
  spend,
}: AbilityDrawSummary): string {
  const parts = [
    ...(activation > 0
      ? [getTranslated("NToActivate", { N: String(activation) })]
      : []),
    ...(spend > 0 ? [`+${spend}`] : []),
  ];
  return `${name}: ${parts.join(", ")}`;
}
