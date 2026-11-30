import type { Stat } from "@lumphammer/investigator-fvtt-types";
import { memo, useCallback, useEffect, useRef, useState } from "react";

import { useActorSnapshot } from "../../hooks/useActorSnapshot";
import { useIsEditable } from "../../hooks/useIsEditable";
import { useSettings } from "../../hooks/useSettings";
import { useActorSheetContext } from "../../hooks/useSheetContexts";
import { assertPCActor } from "../../module/actors/pc";
import { isEffectOn } from "../../module/actors/pcDerived";
import { woundStatusStates } from "../../module/attacks/woundStatus";
import { css, cx } from "../../styled-system/css";
import { badge } from "../../styled-system/recipes";
import { confirmADoodleDo } from "../../functions/confirmADoodleDo";
import { getTranslated } from "../../functions/getTranslated";
import { buttonKeys, clickable } from "../clickable";
import { AsyncNumberInput } from "../inputs/AsyncNumberInput";

/**
 * The stats shown with the name and personal details: those not placed on the
 * combat tab, and those too when there's no combat tab (Moribund World's
 * alternative item types, PCSheetFull).
 */
export const useHeaderStatIds = () =>
  useSettings((s) =>
    Object.keys(s.pcStats).filter(
      (id) =>
        s.mwUseAlternativeItemTypes || s.pcStats[id].placement !== "combat",
    ),
  );

const HeaderStatBadge = ({ id, stat }: { id: string; stat: Stat }) => {
  const { actor } = useActorSheetContext();
  assertPCActor(actor);
  const isEditable = useIsEditable();
  const value =
    useActorSnapshot(
      actor,
      (snapshot): number | undefined => snapshot.system.stats[id],
    ) ?? stat.default;
  const [editing, setEditing] = useState(false);
  const badgeRef = useRef<HTMLElement>(null);
  const editorRef = useRef<HTMLDivElement>(null);
  // whether closing the editor should put focus back on the badge: yes when
  // closed from the keyboard, no when focus has moved somewhere else
  const refocus = useRef(false);

  // The editor comes and goes, so a save can still be on its way when it's
  // opened again, showing the old value. Undoing to that value would then
  // match the actor's data, and Foundry would drop it as no change: so every
  // save is sent, in order, without comparing. Only this stat is sent (the
  // field merges), so a save can't carry another badge's old value back.
  const onChange = useCallback(
    (newVal: number) =>
      actor.update({ system: { stats: { [id]: newVal } } }, { diff: false }),
    [actor, id],
  );

  // losing permission removes the editor without a blur: end the edit, so
  // getting it back doesn't bring back an unfocused editor
  if (editing && !isEditable) {
    setEditing(false);
  }

  useEffect(() => {
    if (editing) {
      const input = editorRef.current?.querySelector("input");
      input?.focus();
      input?.select();
    } else if (refocus.current) {
      refocus.current = false;
      badgeRef.current?.focus();
    }
  }, [editing]);

  const label = <span>{stat.name}</span>;

  if (editing && isEditable) {
    return (
      <div
        ref={editorRef}
        className={cx(
          badge(),
          css({
            display: "inline-flex",
            alignItems: "center",
            gap: "0.5em",
            paddingBlock: "0",
          }),
        )}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) {
            setEditing(false);
          }
        }}
        onKeyDown={(event) => {
          if (
            (event.key === "Enter" || event.key === "Escape") &&
            // not while an input method is composing: its Enter commits it
            !event.nativeEvent.isComposing
          ) {
            event.preventDefault();
            event.stopPropagation();
            refocus.current = true;
            setEditing(false);
          }
        }}
      >
        {label}
        <AsyncNumberInput
          className={css({ width: "6em" })}
          min={stat.min ?? 0}
          max={stat.max}
          value={value}
          onChange={onChange}
          label={stat.name}
          smallButtons
        />
      </div>
    );
  }

  const content = (
    <>
      {label} <strong>{value}</strong>
    </>
  );

  const open = () => setEditing(true);

  if (!isEditable) {
    return <span className={badge()}>{content}</span>;
  }

  return (
    <a
      ref={badgeRef as React.RefObject<HTMLAnchorElement>}
      {...buttonKeys(open)}
      // on press, not click: pressing here closes another badge's editor,
      // which shifts the row, so the release can land somewhere else. The
      // press's own default (focusing what was pressed) comes after the
      // editor has opened and focused its input, and with the badge gone it
      // would focus nothing, blurring and closing the editor: so prevent it.
      onMouseDown={(event) => {
        if (event.button === 0) {
          event.preventDefault();
          open();
        }
      }}
      // and on a click alone, as screen readers and voice control send
      onClick={open}
      data-interactive
      className={badge()}
    >
      {content}
    </a>
  );
};

/**
 * Whether an effect gives a wound status (Hurt, Seriously Wounded, Dead or
 * Foundry's own Defeated): Health shows those already
 */
const isWoundStatusEffect = (effect: { statuses: readonly string[] }) =>
  effect.statuses.some(
    (status) =>
      (woundStatusStates as readonly string[]).includes(status) ||
      status === CONFIG.specialStatusEffects.DEFEATED,
  );

/**
 * The actor's own effects which are on: statuses toggled on it (Exhausted)
 * and any made by hand, but not the wound statuses, which Health shows. Not
 * those an item brings (an ability's) either, which show with the item.
 */
export const useHeaderEffects = () => {
  const { actor } = useActorSheetContext();
  return useActorSnapshot(actor, (snapshot) =>
    snapshot.effects
      .filter((effect) => isEffectOn(effect) && !isWoundStatusEffect(effect))
      .map((effect) => ({
        id: effect._id ?? "",
        name: effect.name,
        img: effect.img,
      })),
  );
};

/** Whether an effect's image is an SVG, so can be drawn in the text colour */
const isSvg = (img: string) => /\.svg(?:[?#]|$)/i.test(img);

const effectIconClass = css({
  display: "inline-block",
  width: "1.1em",
  height: "1.1em",
  marginInlineEnd: "0.3em",
  verticalAlign: "middle",
  objectFit: "contain",
  border: "none",
});

const svgIconClass = css({
  // status icons are usually white on transparent: draw them in the badge's
  // own colour, whatever the theme
  backgroundColor: "currentColor",
  maskSize: "contain",
  maskRepeat: "no-repeat",
  maskPosition: "center",
});

/**
 * An effect on the actor, as a badge with its icon. For anyone who can edit
 * the actor, clicking it offers to remove it.
 */
const HeaderEffectBadge = ({
  id,
  name,
  img,
}: {
  id: string;
  name: string;
  img: string | null | undefined;
}) => {
  const { actor } = useActorSheetContext();
  const isEditable = useIsEditable();
  const icon =
    img == null || img === "" ? null : isSvg(img) ? (
      <span
        aria-hidden="true"
        className={cx(effectIconClass, svgIconClass)}
        style={{ maskImage: `url("${img}")` }}
      />
    ) : (
      <img alt="" src={img} className={effectIconClass} />
    );
  const content = (
    <>
      {icon}
      <span className={css({ verticalAlign: "middle" })}>{name}</span>
    </>
  );
  const removeEffect = async () => {
    const confirmed = await confirmADoodleDo({
      message: "RemoveEffectNameFromActorName",
      confirmText: "Remove",
      cancelText: "Cancel",
      confirmIconClass: "fa-trash",
      resolveFalseOnCancel: true,
      values: { EffectName: name, ActorName: actor.name ?? "" },
    });
    if (confirmed) {
      // it may have gone while the dialog was open
      await actor.effects.get(id)?.delete();
    }
  };
  if (!isEditable) {
    return (
      <span className={badge({ weight: "strong" })} data-testid="effect-badge">
        {content}
      </span>
    );
  }
  return (
    <a
      {...clickable(() => void removeEffect())}
      // as text: the name is the user's, not HTML
      data-tooltip-text={getTranslated("RemoveEffectName", {
        EffectName: name,
      })}
      data-interactive
      className={badge({ weight: "strong" })}
      data-testid="effect-badge"
    >
      {content}
    </a>
  );
};

/**
 * A PC's effects and stats as a line of badges, under the personal details.
 * Effects come first, filled, so a condition like Exhausted stands out. Stats
 * are set once and read now and then, unlike the pools in the sidebar, so
 * each shows its value, and becomes an input when clicked.
 */
export const HeaderStats = memo(function HeaderStats() {
  const ids = useHeaderStatIds();
  const stats = useSettings((s) => s.pcStats);
  const effects = useHeaderEffects();
  if (ids.length === 0 && effects.length === 0) {
    return null;
  }
  return (
    <div
      className={css({
        display: "flex",
        flexWrap: "wrap",
        alignItems: "center",
        gap: "0.25em 0.5em",
        marginTop: "0.5em",
      })}
    >
      {effects.map((effect) => (
        <HeaderEffectBadge key={effect.id} {...effect} />
      ))}
      {ids.map((id) => (
        <HeaderStatBadge key={id} id={id} stat={stats[id]} />
      ))}
    </div>
  );
});
