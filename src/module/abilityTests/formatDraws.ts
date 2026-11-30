// Draws as text, for the cards and the Difficulty prompt

import { getTranslated } from "../../functions/getTranslated";
import type { AbilityDrawSummary } from "./draws";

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
