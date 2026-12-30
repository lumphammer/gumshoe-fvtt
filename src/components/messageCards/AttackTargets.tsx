import { useState } from "react";

import { getTranslated } from "../../functions/getTranslated";
import { signed } from "../../functions/signed";
import { assertGame } from "../../functions/isGame";
import { canUserActOnAttack } from "../../module/attacks/applyAttackDamage";
import type {
  AttackEdit,
  TargetUpdate,
} from "../../module/attacks/attackEdits";
import {
  getAttackData,
  isAttackMessage,
  pickSingleTargetToken,
  pickTargetTokens,
} from "../../module/attacks/attackTargets";
import { editAttack } from "../../module/attacks/editAttack";
import type { LethalityOutcome } from "../../module/attacks/lethality";
import { formatLethality } from "../../module/attacks/lethality";
import type {
  ResolveOptions,
  TargetActorInfo,
} from "../../module/attacks/resolveAttackTarget";
import {
  getInstanceShares,
  resolveAttackTargetInAttack,
} from "../../module/attacks/resolveAttackTarget";
import type { DamageStep } from "../../module/attacks/resolveDamage";
import type { Cover, WoundState } from "../../module/attacks/rules";
import {
  canWalkFireFrom,
  getWoundState,
  isMultiTargetAttack,
  shotDryMaxTargets,
} from "../../module/attacks/rules";
import type { AttackData, AttackTargetData } from "../../module/attacks/types";
import { getReplaceableRoll } from "../../module/attacks/stayDownRules";
import { useSettings } from "../../hooks/useSettings";
import { getTargetActorInfoIn } from "../../module/attacks/targetActorInfo";
import { darknessText } from "../../module/darkness/darknessText";
import type { Darkness } from "../../module/darkness/rules";
import {
  darknessValues,
  getDarknessHitThresholdModifier,
  litUpHitThresholdModifier,
} from "../../module/darkness/rules";
import { surprisedTargetHitThresholdModifier } from "../../module/surprise/rules";
import { Translate } from "../Translate";
import { StayDownAction } from "./StayDownAction";
import type { TargetView } from "./useAttackSnapshots";
import { useResolveOptions, useTargetViews } from "./useAttackSnapshots";
import { WalkingFireActions } from "./WalkingFireActions";
import { css } from "../../styled-system/css";
import { clickable } from "../clickable";

/** how long to wait for the GM to apply damage before re-enabling buttons */
const gmRequestTimeoutMs = 5000;

const woundStateText: Record<WoundState, string> = {
  ok: "WoundStateOk",
  hurt: "WoundStateHurt",
  seriouslyWounded: "WoundStateSeriouslyWounded",
  dead: "WoundStateDead",
};

const coverText: Record<Cover, string> = {
  exposed: "CoverExposed",
  partial: "CoverPartial",
  full: "CoverFull",
};

/** "Dark (+2)", or just "Dark" if it makes no difference */
const withModifier = (text: string, modifier: number) =>
  modifier === 0 ? text : `${text} (${signed(modifier)})`;

/** Something about a target which is ticked, and can be changed */
const TargetCheckbox = ({
  label,
  tooltip,
  checked,
  onChange,
}: {
  label: string;
  tooltip?: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) => (
  <label
    title={tooltip}
    className={css({ display: "flex", alignItems: "center", gap: "0.3em" })}
  >
    <input
      type="checkbox"
      checked={checked}
      onChange={(e) => onChange(e.currentTarget.checked)}
      className={css({ margin: 0 })}
    />
    {label}
  </label>
);

const GunfireText = ({ step }: { step: DamageStep }) => {
  return step.gunfireExtra > 0 ? (
    <>
      {` + ${step.gunfireExtra} `}(<Translate>GunfireBonus</Translate>)
    </>
  ) : null;
};

const lethalityOutcomeText: Record<LethalityOutcome, string> = {
  dies: "LethalityDies",
  seriouslyWounded: "WoundStateSeriouslyWounded",
  hurt: "WoundStateHurt",
  damage: "",
};

/** e.g. "die 2: Seriously Wounded", or "die 3: 8 − 1" */
const LethalityStepText = ({ step }: { step: DamageStep }) => {
  const result = step.lethality;
  if (step.instance.kind !== "lethality" || !result) return null;
  return (
    <>
      <Translate values={{ Die: String(step.instance.die) }}>
        LethalityDieDie
      </Translate>
      {": "}
      {result.outcome === "damage" ? (
        <>
          {result.rolledDamage}
          {step.armorReduction > 0 && ` − ${step.armorReduction}`}
        </>
      ) : (
        <b>
          <Translate>{lethalityOutcomeText[result.outcome]}</Translate>
        </b>
      )}
      <GunfireText step={step} />
    </>
  );
};

type AttackTargetRowProps = {
  msg: ChatMessage;
  attack: AttackData;
  target: AttackTargetData;
  /** the target's actor, from its snapshot */
  view: TargetView;
  /** every target's actor info (a burst's bullets are shared between them) */
  infoFor: (target: AttackTargetData) => TargetActorInfo;
  options: ResolveOptions;
  canAct: boolean;
};

const AttackTargetRow = ({
  msg,
  attack,
  target,
  view,
  infoFor,
  options,
  canAct,
}: AttackTargetRowProps) => {
  const resolved = resolveAttackTargetInAttack(
    attack,
    target,
    infoFor,
    options,
  );
  const isApplied = target.applied !== null;
  const canEdit = canAct && !isApplied;
  // the first target of Trail of Cthulhu's automatic fire takes whatever
  // damage the others don't
  const [firstTarget, ...extraTargets] = attack.targets;
  const isExtraTarget = attack.marginAutofire && target.id !== firstTarget.id;
  const canReshare = canEdit && firstTarget.applied === null;
  const canRemove = attack.marginAutofire
    ? canReshare && (isExtraTarget || extraTargets.length === 0)
    : canEdit;
  // (only worth working out for them)
  const maxInstances = isExtraTarget
    ? resolved.bulletCount + getInstanceShares(attack, infoFor, options)[0] - 1
    : 1;
  const instanceText = attack.marginAutofire ? "InstanceN" : "BulletN";
  const exists = view.exists;
  const shownName = view.name ?? target.name;
  const { canSeeHealth } = view;
  const [busy, setBusy] = useState(false);

  // when the GM is doing it for us, the card will re-render (and so reset)
  // once they have. Until then, stay busy so a double-click can't send a
  // second request - but not forever, in case the GM never answers.
  const runEdit = async (edit: AttackEdit) => {
    setBusy(true);
    // (no try/finally: React Compiler can't compile one yet)
    const outcome = await editAttack(msg, edit).catch((e: unknown) => {
      setBusy(false);
      throw e;
    });
    if (outcome === "requested") {
      setTimeout(() => setBusy(false), gmRequestTimeoutMs);
    } else {
      setBusy(false);
    }
  };

  const updateTarget = (update: TargetUpdate) =>
    runEdit({ kind: "updateTarget", targetId: target.id, update });

  const onChangeCover = (e: React.ChangeEvent<HTMLSelectElement>) => {
    void updateTarget({ cover: e.currentTarget.value as Cover });
  };

  const onChangeDarkness = (e: React.ChangeEvent<HTMLSelectElement>) => {
    void updateTarget({ darkness: e.currentTarget.value as Darkness });
  };

  // what's already on the card stays, if a rule's turned off
  const rules = useSettings((s) => ({
    darkness: s.useDarkness,
    surprise: s.useSurprise && s.surpriseLowersHitThreshold,
  }));
  const darknessLabel = (darkness: Darkness) =>
    withModifier(
      getTranslated(darknessText[darkness]),
      getDarknessHitThresholdModifier(darkness, attack.rangeName),
    );
  const litUpLabel = withModifier(
    getTranslated("LitUp"),
    litUpHitThresholdModifier,
  );
  const surprisedLabel = withModifier(
    getTranslated("Surprised"),
    surprisedTargetHitThresholdModifier,
  );
  const showDarkness = canEdit && rules.darkness;
  const showLitUp = showDarkness || target.litUp;
  const showSurprised = (canEdit && rules.surprise) || target.surprised;

  const onChangeArmor = (e: React.FocusEvent<HTMLInputElement>) => {
    const text = e.currentTarget.value.trim();
    const armorOverride = text === "" ? null : Number(text);
    if (armorOverride !== null && Number.isNaN(armorOverride)) return;
    if (armorOverride === resolved.armor) return;
    void updateTarget({ armorOverride });
  };

  const onRollDamage = () =>
    runEdit({ kind: "rollDamage", targetId: target.id });
  const onApply = () =>
    runEdit({ kind: "applyDamage", targetId: target.id, undo: false });
  const onUndo = () =>
    runEdit({ kind: "applyDamage", targetId: target.id, undo: true });

  // Shot Dry's extra damage goes to a lone target automatically; with more,
  // the attacker picks up to two. Once any of those has had damage applied,
  // the choice is locked in.
  const shotDryChosenCount = attack.targets.filter(
    (t) => t.shotDryBonus,
  ).length;
  const shotDryLocked = attack.targets.some(
    (t) => t.shotDryBonus && t.applied !== null,
  );
  const canChooseShotDry =
    canEdit && attack.targets.length > 1 && !shotDryLocked;

  const onChangeShotDry = (e: React.ChangeEvent<HTMLInputElement>) => {
    void updateTarget({ shotDryBonus: e.currentTarget.checked });
  };

  const onRemove = () => runEdit({ kind: "removeTarget", targetId: target.id });

  const damage = resolved.damage;
  const replaceableRoll = getReplaceableRoll(attack, target, resolved);
  const shownHealth = isApplied
    ? target.applied?.newHealth
    : exists
      ? view.info.health
      : null;

  const woundState = isApplied
    ? getWoundState(target.applied?.newHealth ?? 0, resolved.diesBelowZero)
    : (damage?.woundState ?? "ok");

  const action = !exists ? null : resolved.missingRollCount > 0 ? (
    canAct && (
      <button type="button" disabled={busy} onClick={onRollDamage}>
        <i className="fas fa-dice" /> <Translate>Roll damage</Translate>
      </button>
    )
  ) : isApplied ? (
    <div
      className={css({
        display: "grid",
        gridTemplateColumns: "1fr 1fr",
        gap: "0.3em",
        alignItems: "center",
      })}
    >
      <span className={css({ textAlign: "center" })}>
        <i className="fas fa-check" /> <Translate>Applied</Translate>
      </span>
      {canAct && (
        <button type="button" disabled={busy} onClick={onUndo}>
          <i className="fas fa-undo" /> <Translate>Undo</Translate>
        </button>
      )}
    </div>
  ) : (
    canAct &&
    damage && (
      <button type="button" disabled={busy} onClick={onApply}>
        <i className="fas fa-heart-broken" />{" "}
        <Translate>Apply damage</Translate>
      </button>
    )
  );

  return (
    <div
      className={css({
        padding: "0.4em 0",
        borderTop: "1px solid #0003",
      })}
      style={{ opacity: exists ? 1 : 0.6 }}
    >
      {/* HEADER */}
      <div
        className={css({
          display: "grid",
          gridTemplateColumns: "2em 1fr max-content",
          columnGap: "0.5em",
          alignItems: "center",
          marginBottom: "0.3em",
        })}
      >
        <img
          src={target.img}
          alt=""
          className={css({ width: "2em", height: "2em", border: "none" })}
        />
        <div>
          <b>{shownName}</b>
          {!exists && (
            <>
              {" "}
              (<Translate>Missing</Translate>)
            </>
          )}
          {target.walked && (
            <>
              {" "}
              (
              <Translate>
                {attack.marginAutofire ? "Extra target" : "Walked fire"}
              </Translate>
              )
            </>
          )}
        </div>
        <div>
          {canRemove && (
            <a {...clickable(onRemove)} title={getTranslated("Remove target")}>
              <i className="fas fa-times" />
            </a>
          )}
        </div>
      </div>

      {/* DETAILS */}
      <div
        className={css({
          display: "grid",
          gridTemplateColumns: "max-content 1fr",
          columnGap: "0.75em",
          rowGap: "0.2em",
          alignItems: "center",
          minHeight: "1.8em",
          "& > .label": {
            opacity: 0.75,
          },
        })}
      >
        <span className="label">
          <Translate>Cover</Translate>
        </span>
        <span>
          {canEdit ? (
            <select
              value={target.cover}
              onChange={onChangeCover}
              aria-label={getTranslated("CoverForTokenName", {
                TokenName: shownName,
              })}
              className={css({ width: "100%" })}
            >
              {(Object.keys(coverText) as Cover[]).map((cover) => (
                <option key={cover} value={cover}>
                  {getTranslated(coverText[cover])}
                </option>
              ))}
            </select>
          ) : (
            <Translate>{coverText[target.cover]}</Translate>
          )}
        </span>

        {(showDarkness || target.darkness !== "none") && (
          <>
            <span className="label">
              <Translate>Darkness</Translate>
            </span>
            <span>
              {canEdit ? (
                <select
                  value={target.darkness}
                  onChange={onChangeDarkness}
                  aria-label={getTranslated("DarknessForTokenName", {
                    TokenName: shownName,
                  })}
                  className={css({ width: "100%" })}
                >
                  {darknessValues.map((darkness) => (
                    <option key={darkness} value={darkness}>
                      {darknessLabel(darkness)}
                    </option>
                  ))}
                </select>
              ) : (
                darknessLabel(target.darkness)
              )}
            </span>
          </>
        )}

        {(showLitUp || showSurprised) && (
          <span
            className={css({
              gridColumn: "2",
              display: "flex",
              flexWrap: "wrap",
              columnGap: "1em",
            })}
          >
            {canEdit ? (
              <>
                {showLitUp && (
                  <TargetCheckbox
                    label={litUpLabel}
                    tooltip={getTranslated("LitUpHint")}
                    checked={target.litUp}
                    onChange={(litUp) => void updateTarget({ litUp })}
                  />
                )}
                {showSurprised && (
                  <TargetCheckbox
                    label={surprisedLabel}
                    checked={target.surprised}
                    onChange={(surprised) => void updateTarget({ surprised })}
                  />
                )}
              </>
            ) : (
              <>
                {showLitUp && <span>{litUpLabel}</span>}
                {showSurprised && <span>{surprisedLabel}</span>}
              </>
            )}
          </span>
        )}

        <span className="label">
          <Translate>Hit threshold</Translate>
        </span>
        <span>
          {resolved.hitThreshold}:{" "}
          <b>
            <Translate>{resolved.isHit ? "Hit" : "Miss"}</Translate>
          </b>
          {resolved.isCritical && (
            <>
              {" "}
              (<Translate>Critical!</Translate>)
            </>
          )}
        </span>

        {resolved.isHit && (
          <>
            <span className="label">
              <Translate>Armor</Translate>
            </span>
            <span>
              {canEdit ? (
                <input
                  // remount when the value changes underneath us
                  key={resolved.armor}
                  type="number"
                  defaultValue={resolved.armor}
                  onBlur={onChangeArmor}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") e.currentTarget.blur();
                  }}
                  className={css({ width: "4em" })}
                />
              ) : (
                resolved.armor
              )}
            </span>
          </>
        )}

        {resolved.isHit && resolved.lethality && (
          <>
            <span className="label">
              <Translate>Lethality</Translate>
            </span>
            <span>{formatLethality(resolved.lethality)}</span>
          </>
        )}

        {resolved.isHit && attack.fireMode === "burst" && (
          <>
            <span className="label">
              <Translate>Bullets</Translate>
            </span>
            <span>{resolved.bulletCount}</span>
          </>
        )}

        {resolved.isHit && attack.marginAutofire && (
          <>
            <span className="label">
              <Translate>Instances</Translate>
            </span>
            <span data-testid="instances">
              {isExtraTarget && canReshare && maxInstances > 1 ? (
                <select
                  value={resolved.bulletCount}
                  aria-label={getTranslated("InstancesForTokenName", {
                    TokenName: shownName,
                  })}
                  onChange={(e) =>
                    void updateTarget({
                      instances: Number(e.currentTarget.value),
                    })
                  }
                >
                  {/* (none, if the roll no longer has enough to go round) */}
                  {resolved.bulletCount === 0 && <option value={0}>0</option>}
                  {Array.from({ length: maxInstances }, (_, i) => (
                    <option key={i} value={i + 1}>
                      {i + 1}
                    </option>
                  ))}
                </select>
              ) : (
                resolved.bulletCount
              )}
            </span>
          </>
        )}

        {/* a chosen target which has become a miss stays here, so it can be
            unchosen to free up its slot */}
        {attack.isShotDry && (resolved.isHit || target.shotDryBonus) && (
          <>
            <span className="label">
              <Translate>Shot dry</Translate>
            </span>
            <span>
              {canChooseShotDry && (
                <input
                  type="checkbox"
                  checked={target.shotDryBonus}
                  disabled={
                    !target.shotDryBonus &&
                    shotDryChosenCount >= shotDryMaxTargets
                  }
                  onChange={onChangeShotDry}
                  aria-label={getTranslated("ShotDryChooseTarget", {
                    TokenName: shownName,
                  })}
                  className={css({
                    margin: "0 0.4em 0 0",
                    verticalAlign: "middle",
                  })}
                />
              )}
              {resolved.shotDryExtraDice > 0 ? (
                <Translate values={{ N: String(resolved.shotDryExtraDice) }}>
                  ShotDryExtraDiceN
                </Translate>
              ) : (
                canChooseShotDry && <Translate>ShotDryChooseTargets</Translate>
              )}
            </span>
          </>
        )}

        {resolved.isHit && target.damageRolls.length > 0 && (
          <>
            <span className="label">
              <Translate>Damage</Translate>
            </span>
            <span data-testid="target-damage">
              {resolved.missingRollCount > 0 ? (
                // waiting on more rolls (e.g. cover changed and now more
                // bullets hit), so show the ones we have so far
                resolved.lethality ? (
                  target.damageRolls.map((r, i) => (
                    <span key={i} className={css({ display: "block" })}>
                      <Translate values={{ Die: String(r.die) }}>
                        LethalityDieDie
                      </Translate>
                    </span>
                  ))
                ) : (
                  target.damageRolls.map((r) => r.total).join(", ")
                )
              ) : !damage &&
                (resolved.lethality || resolved.instances.length > 1) ? (
                // no Health to resolve against, so just show what each
                // bullet rolled
                resolved.instances.map((instance, i) => (
                  <span key={i} className={css({ display: "block" })}>
                    {resolved.bulletCount > 1 && (
                      <>
                        <Translate values={{ N: String(instance.bullet) }}>
                          {instanceText}
                        </Translate>
                        {": "}
                      </>
                    )}
                    {instance.kind === "lethality" ? (
                      <Translate values={{ Die: String(instance.die) }}>
                        LethalityDieDie
                      </Translate>
                    ) : (
                      instance.amount
                    )}
                  </span>
                ))
              ) : damage && (resolved.lethality || damage.steps.length > 1) ? (
                damage.steps.map((step, i) => (
                  <span key={i} className={css({ display: "block" })}>
                    {resolved.bulletCount > 1 && (
                      <>
                        <Translate values={{ N: String(step.instance.bullet) }}>
                          {instanceText}
                        </Translate>
                        {": "}
                      </>
                    )}
                    {step.instance.kind === "lethality" ? (
                      <LethalityStepText step={step} />
                    ) : (
                      <>
                        {step.rolled}
                        {step.armorReduction > 0 && ` − ${step.armorReduction}`}
                        <GunfireText step={step} />
                      </>
                    )}
                  </span>
                ))
              ) : (
                <>
                  {target.damageRolls
                    .slice(0, resolved.isCritical ? 2 : 1)
                    .map((r) => r.total)
                    .join(" + ")}
                  {damage?.steps.map((step, i) => (
                    <span key={i}>
                      {step.armorReduction > 0 && ` − ${step.armorReduction}`}
                      <GunfireText step={step} />
                    </span>
                  ))}
                </>
              )}
            </span>
          </>
        )}

        {resolved.isHit &&
          target.damageRolls.slice(0, resolved.requiredRollCount).map(
            ({ die, rolledDie }, i) =>
              rolledDie !== null && (
                <span key={i} className={css({ gridColumn: "2" })}>
                  <i>
                    <Translate>AndStayDown</Translate>
                  </i>{" "}
                  (
                  <Translate
                    values={{ Spend: String(die), Die: String(rolledDie) }}
                  >
                    StayDownReplaced
                  </Translate>
                  )
                </span>
              ),
          )}

        {resolved.isHit && (damage || isApplied) && (
          <>
            <span className="label">
              <Translate>Health</Translate>
            </span>
            <span>
              {canSeeHealth && shownHealth !== null && (
                <>
                  {isApplied
                    ? `${target.applied?.previousHealth} → ${target.applied?.newHealth}`
                    : `${shownHealth} → ${damage?.finalHealth}`}{" "}
                </>
              )}
              <b>
                (<Translate>{woundStateText[woundState]}</Translate>)
              </b>
            </span>
          </>
        )}
      </div>

      {canEdit && exists && replaceableRoll && isAttackMessage(msg) && (
        <StayDownAction
          msg={msg}
          targetId={target.id}
          attackSpend={attack.attackSpend}
          roll={replaceableRoll}
          busy={busy}
          runEdit={runEdit}
        />
      )}

      {/* ACTION */}
      {resolved.isHit && action && (
        <div className={css({ marginTop: "0.4em" })}>{action}</div>
      )}
    </div>
  );
};

const missingTarget: TargetView = {
  exists: false,
  name: null,
  info: getTargetActorInfoIn(null),
  canSeeHealth: false,
};

type AttackTargetsProps = {
  msg: ChatMessage;
};

/**
 * The attack's targets. The message's own data is fixed for as long as this
 * is mounted (Foundry renders the card again, with a new root, when it
 * changes); the targets' actors come through their snapshots.
 */
export const AttackTargets = ({ msg }: AttackTargetsProps) => {
  assertGame(game);
  const walkingFireOn = useSettings(
    (s) => s.useLethalityAndAutofire && s.useWalkingFire,
  );
  const attack = getAttackData(msg);
  const canAct = canUserActOnAttack(game.user, msg) && msg.isOwner;
  const views = useTargetViews(attack?.targets ?? []);
  const options = useResolveOptions();
  const infoFor = (target: AttackTargetData) =>
    views[target.id]?.info ?? getTargetActorInfoIn(null);

  // which tokens are this user's targets, so work that out here
  const onAddTargets = async () => {
    const tokenUuids = pickTargetTokens().flatMap((token) =>
      token.uuid ? [token.uuid] : [],
    );
    if (tokenUuids.length === 0) return;
    await editAttack(msg, { kind: "addTargets", tokenUuids });
  };

  const onSetTarget = async () => {
    const tokenUuid = pickSingleTargetToken()?.uuid;
    if (!tokenUuid) return;
    await editAttack(msg, { kind: "setTarget", tokenUuid });
  };

  if (!attack) {
    return null;
  }

  const isMultiTarget = isMultiTargetAttack(attack);
  const canWalkFire =
    canAct &&
    attack.targets.length > 0 &&
    !attack.gunFoundEmpty &&
    (attack.marginAutofire
      ? // the first target always keeps one instance of damage
        attack.targets[0].applied === null &&
        getInstanceShares(attack, infoFor, options)[0] > 1
      : walkingFireOn && canWalkFireFrom(attack.fireMode));

  return (
    <div className={css({ marginTop: "0.5em" })}>
      {attack.targets.map((target) => (
        <AttackTargetRow
          key={target.id}
          msg={msg}
          attack={attack}
          target={target}
          view={views[target.id] ?? missingTarget}
          infoFor={infoFor}
          options={options}
          canAct={canAct}
        />
      ))}
      {/* once damage has been applied, the attack is done with */}
      {canAct &&
        isMultiTarget &&
        attack.targets.every((t) => t.applied === null) && (
          <div
            className={css({
              paddingTop: "0.4em",
              borderTop: "1px solid #0003",
            })}
          >
            <button type="button" onClick={onAddTargets}>
              <i className="fas fa-crosshairs" />{" "}
              <Translate>Add targets</Translate>
            </button>
          </div>
        )}
      {/* once fire has been walked, the targets are what was paid for */}
      {canAct &&
        !isMultiTarget &&
        attack.targets.length <= 1 &&
        !attack.targets.some((t) => t.walked) &&
        attack.targets.every((t) => t.applied === null) && (
          <div
            className={css({
              paddingTop: "0.4em",
              borderTop: "1px solid #0003",
            })}
          >
            <button type="button" onClick={onSetTarget}>
              <i className="fas fa-crosshairs" />{" "}
              <Translate>
                {attack.targets.length === 0 ? "Add target" : "Change target"}
              </Translate>
            </button>
          </div>
        )}
      {canWalkFire && isAttackMessage(msg) && (
        <WalkingFireActions
          msg={msg}
          attack={attack}
          infoFor={infoFor}
          options={options}
        />
      )}
    </div>
  );
};

AttackTargets.displayName = "AttackTargets";
