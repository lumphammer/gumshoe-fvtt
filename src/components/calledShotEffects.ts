import { getTranslated } from "../functions/getTranslated";
import { signed } from "../functions/signed";
import type { CalledShot } from "../module/calledShots/rules";

/** What aiming there does, e.g. "Hit Threshold +2, damage +2" */
export const calledShotEffects = ({
  hitThresholdModifier,
  damageModifier,
}: CalledShot): string =>
  [
    getTranslated("CalledShotHitThresholdN", {
      N: signed(hitThresholdModifier),
    }),
    ...(damageModifier === 0
      ? []
      : [getTranslated("CalledShotDamageN", { N: signed(damageModifier) })]),
  ].join(", ");
