import React from "react";
import { getTranslated } from "../../functions/getTranslated";
import { signed } from "../../functions/signed";

import { openSheet } from "../../functions/openSheet";
import { useMaybeItemSelector } from "../../hooks/useItemSnapshot";
import { isAttackMessage } from "../../module/attacks/attackTargets";
import { formatLethality } from "../../module/attacks/lethality";
import type { FireMode } from "../../module/attacks/rules";
import type { InvestigatorItem } from "../../module/items/InvestigatorItem";
import { useSettings } from "../../hooks/useSettings";
import { calledShotEffects } from "../calledShotEffects";
import { Translate } from "../Translate";
import { AttackTargets } from "./AttackTargets";
import { DiceTerms } from "./DiceTerms";
import { formatPoolSpend } from "../../module/abilityTests/formatDraws";
import { MasterySpend } from "./MasterySpend";
import { DamagingFailureNotice } from "./TestResolution";
import { css, cx } from "../../styled-system/css";
import { clickable } from "../clickable";

const fireModeText: Record<FireMode, string> = {
  single: "FireModeSingle",
  burst: "FireModeBurst",
  fullAuto: "FireModeFullAuto",
};

interface AttackCardProps {
  msg: ChatMessage;
  weapon: InvestigatorItem | undefined;
  rangeName: string | null;
  name: string | null;
  imageUrl: string | null;
}

export const AttackCard = React.memo(
  ({ msg, rangeName, weapon, name, imageUrl }: AttackCardProps) => {
    // the weapon's own name and picture, as they are now
    const header = useMaybeItemSelector(weapon, (snapshot) =>
      snapshot ? { name: snapshot.name, img: snapshot.img ?? null } : null,
    );
    const lethalityOn = useSettings((s) => s.useLethalityAndAutofire);
    const damageApplicationOn = useSettings((s) => s.useDamageApplication);

    const onClickWeaponName = () => {
      openSheet(weapon);
    };

    const img = header?.img ?? imageUrl;

    // @ts-expect-error fvtt-types
    const poolRolls = msg.rolls?.[0]?.terms[0]?.rolls;
    const hitRoll = poolRolls[0];
    const damageRoll = poolRolls[1];

    const lethality =
      isAttackMessage(msg) && lethalityOn ? msg.system.lethality : null;

    const fireMode = isAttackMessage(msg) ? msg.system.fireMode : "single";
    const isShotDry = isAttackMessage(msg) && msg.system.isShotDry;
    const rangeSpend = isAttackMessage(msg) ? msg.system.rangeSpend : 0;
    const pools = isAttackMessage(msg) ? msg.system.pools : [];
    const extraDieSpend = isAttackMessage(msg) ? msg.system.extraDieSpend : 0;
    const weaponJammed = isAttackMessage(msg) && msg.system.weaponJammed;
    const marginAutofire = isAttackMessage(msg) && msg.system.marginAutofire;
    const calledShot = isAttackMessage(msg) ? msg.system.calledShot : null;
    // attacking with an ability the attacker has no rating in
    const zeroRatedHitThresholdModifier = isAttackMessage(msg)
      ? msg.system.zeroRatedHitThresholdModifier
      : 0;
    const damagingFailure =
      isAttackMessage(msg) &&
      msg.system.oneIsDamagingFailure &&
      msg.system.hitDie === 1;

    const secondPistolSpend = isAttackMessage(msg)
      ? msg.system.secondPistolSpend
      : 0;
    const secondTargetModifier = isAttackMessage(msg)
      ? msg.system.secondTargetHitThresholdModifier
      : 0;
    const gunFoundEmpty = isAttackMessage(msg) && msg.system.gunFoundEmpty;

    // older attack messages don't have targets at all
    const showTargets =
      isAttackMessage(msg) &&
      (damageApplicationOn || msg.system.targets.length > 0);

    return (
      <>
        <div
          className={cx(
            "dice-roll",
            css({
              position: "relative",
              display: "grid",
              gridTemplateColumns: "max-content 1fr",
              gridTemplateRows:
                "max-content minmax(0, max-content) max-content",
              gridTemplateAreas:
                '"image headline" ' +
                '"image hit-terms" ' +
                '"image hit-body" ' +
                '"image damage-terms" ' +
                '"image damage-body" ',
              alignItems: "center",
            }),
          )}
        >
          {/* IMAGE */}
          <div
            className={css({
              height: "4em",
              width: "4em",
              gridArea: "image",
              backgroundSize: "cover",
              backgroundRepeat: "no-repeat",
              backgroundPosition: "center",
              transform: "scale(0.9) rotate(-5deg)",
              boxShadow: "[0 0 0.5em black]",
              marginRight: "1em",
              alignSelf: "start",
            })}
            style={{ backgroundImage: `url(${img})` }}
          />
          {/* HEADLINE */}
          <div
            className={css({
              gridArea: "headline",
            })}
          >
            <b>
              {header ? (
                <a {...clickable(onClickWeaponName)}>{name ?? header.name}</a>
              ) : (
                name
              )}
            </b>{" "}
            (<Translate>{rangeName || ""}</Translate>
            {rangeSpend > 0 && (
              <>
                {", "}
                <Translate values={{ N: String(rangeSpend) }}>
                  RangeSpentN
                </Translate>
              </>
            )}
            )
            {fireMode !== "single" && (
              <>
                {" · "}
                <Translate>{fireModeText[fireMode]}</Translate>
              </>
            )}
            {lethality && ` · ${formatLethality(lethality)}`}
          </div>
          {/* HIT TERMS */}

          <div
            className={css({
              gridArea: "hit-terms",
            })}
          >
            <Translate>Hit roll</Translate>
            {": "}
            <DiceTerms terms={hitRoll.terms} />
            {" ="}
            <MasterySpend spend={extraDieSpend} />
            {pools.map((pool, i) => (
              <div key={i} data-testid="pool-draw">
                {formatPoolSpend(pool)}
              </div>
            ))}
          </div>
          {/* HIT RESULT */}
          <a
            className={cx(
              "dice-total",
              css({
                gridArea: "hit-body",
              }),
            )}
          >
            {hitRoll.total}
          </a>

          {/* DAMAGE TERMS */}

          <div
            className={css({
              gridArea: "damage-terms",
            })}
          >
            <Translate>Damage</Translate>
            {": "}
            <DiceTerms terms={damageRoll.terms} />
            {" ="}
          </div>
          {/* DAMAGE RESULT */}
          <a
            className={cx(
              "dice-total",
              css({
                gridArea: "damage-body",
              }),
            )}
          >
            {damageRoll.total}
          </a>
        </div>
        {calledShot && (
          <div
            data-testid="called-shot"
            className={css({ marginTop: "0.3em" })}
          >
            <Translate>Called shot</Translate>
            {": "}
            <b>{calledShot.name}</b> ({calledShotEffects(calledShot)})
          </div>
        )}
        {(secondPistolSpend > 0 || secondTargetModifier !== 0) && (
          <div
            data-testid="two-pistols"
            className={css({ marginTop: "0.3em" })}
          >
            <Translate>Two pistols</Translate>
            {": "}
            {[
              ...(secondPistolSpend > 0
                ? [
                    getTranslated("NSpentToFireBoth", {
                      N: String(secondPistolSpend),
                    }),
                  ]
                : []),
              ...(secondTargetModifier !== 0
                ? [
                    getTranslated("ZeroRatedHitThresholdN", {
                      N: signed(secondTargetModifier),
                    }),
                  ]
                : []),
            ].join(", ")}
          </div>
        )}
        {zeroRatedHitThresholdModifier !== 0 && (
          <div
            data-testid="zero-rated-hit-threshold"
            className={css({ marginTop: "0.3em" })}
          >
            <Translate>Zero-rated</Translate>
            {": "}
            <Translate values={{ N: signed(zeroRatedHitThresholdModifier) }}>
              ZeroRatedHitThresholdN
            </Translate>
          </div>
        )}
        {damagingFailure && (
          <div className={css({ marginTop: "0.3em" })}>
            <DamagingFailureNotice />
          </div>
        )}
        {gunFoundEmpty && (
          <div
            data-testid="gun-found-empty"
            className={css({ marginTop: "0.3em" })}
          >
            <i className="fas fa-exclamation-circle" />{" "}
            <b>
              <Translate>Empty</Translate>!
            </b>{" "}
            <Translate>GunFoundEmptyNotice</Translate>
          </div>
        )}
        {isShotDry && (
          <div className={css({ marginTop: "0.3em" })}>
            <i className="fas fa-exclamation-circle" />{" "}
            <b>
              <Translate>Shot dry</Translate>!
            </b>{" "}
            <Translate>ShotDryNotice</Translate>
          </div>
        )}
        {marginAutofire && !weaponJammed && (
          <div className={css({ marginTop: "0.3em" })}>
            <Translate>FullAutoReloadNotice</Translate>
          </div>
        )}
        {weaponJammed && (
          <div className={css({ marginTop: "0.3em" })}>
            <i className="fas fa-exclamation-circle" />{" "}
            <b>
              <Translate>Jammed</Translate>!
            </b>{" "}
            <Translate>
              {marginAutofire ? "JammedOnOneNotice" : "JammedNotice"}
            </Translate>
          </div>
        )}
        {showTargets && <AttackTargets msg={msg} />}
      </>
    );
  },
);

AttackCard.displayName = "AttackCard";
