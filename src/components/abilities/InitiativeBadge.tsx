import * as c from "../../constants";
import { getTranslated } from "../../functions/getTranslated";
import { useActorSnapshot } from "../../hooks/useActorSnapshot";
import { useIsEditable } from "../../hooks/useIsEditable";
import { useSettings } from "../../hooks/useSettings";
import { isActiveCharacterActor } from "../../module/actors/types";
import { css, cx } from "../../styled-system/css";
import { badge } from "../../styled-system/recipes";
import { clickable } from "../clickable";
import { Translate } from "../Translate";

interface InitiativeBadgeProps {
  /** Only to write through */
  actor: Actor.Implementation | null;
  abilityName: string;
}

/**
 * Whether a combat ability is the one its character uses for initiative, as a
 * badge that makes it so. There's always one, so to switch it off, pick
 * another. Nothing for other abilities.
 */
export const InitiativeBadge = ({
  actor,
  abilityName,
}: InitiativeBadgeProps) => {
  const isEditable = useIsEditable();
  const isCombatAbility = useSettings((s) =>
    s.combatAbilities.includes(abilityName),
  );
  const isActive = useActorSnapshot(
    actor,
    (snapshot) =>
      (snapshot?.type === c.pc || snapshot?.type === c.npc) &&
      snapshot.system.initiativeAbility === abilityName,
  );
  // only a character's ability can be their initiative ability
  if (!isActiveCharacterActor(actor) || !isCombatAbility) return null;
  // one that isn't, and can't be made to be, has nothing to say
  if (!isEditable && !isActive) return null;

  const className = cx(badge(), css({ marginInline: "0.25em" }));
  const label = <Translate>Initiative</Translate>;
  if (!isEditable) {
    return (
      <span data-pressed className={className}>
        {label}
      </span>
    );
  }
  const activate = () => {
    if (isActive) return;
    void actor.update({ system: { initiativeAbility: abilityName } });
  };
  return (
    <a
      {...clickable(activate)}
      aria-pressed={isActive}
      data-interactive
      title={getTranslated(isActive ? "UsedForInitiative" : "UseForInitiative")}
      className={className}
    >
      {label}
      {/* aria-pressed says it already */}
      <span
        aria-hidden="true"
        className={css({
          display: "inline-block",
          paddingLeft: "0.25em",
          width: "1em",
          fontWeight: "bold",
        })}
      >
        {isActive ? "✓" : "✗"}
      </span>
    </a>
  );
};
