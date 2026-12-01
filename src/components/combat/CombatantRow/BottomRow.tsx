import { memo, useMemo } from "react";

import { cx } from "../../../styled-system/css";
import { getTranslated } from "../../../functions/getTranslated";
import { assertGame } from "../../../functions/isGame";
import { isClassicCombatant } from "../../../module/combat/classicCombatant";
import { useCombatantContext } from "./CombatantContext";

export const BottomRow = memo(function BottomRow() {
  assertGame(game);
  const localize = game.i18n.localize.bind(game.i18n);

  const { combatant, combatantState, resource, effects } =
    useCombatantContext();
  const goesFirst =
    combatantState.type === "classic" ? combatantState.system.goesFirst : null;

  // based on foundry's CombatTracker#_formatEffectsTooltip
  const effectsTooltip = useMemo(() => {
    if (!effects.length) return "";
    const ul = document.createElement("ul");
    ul.classList.add("effects-tooltip", "plain");
    for (const effect of effects) {
      const img = document.createElement("img");
      img.src = effect.img ?? "";
      img.alt = effect.name;
      const span = document.createElement("span");
      span.textContent = effect.name;
      const li = document.createElement("li");
      li.append(img, span);
      ul.append(li);
    }
    return ul.outerHTML;
  }, [effects]);

  return (
    <div className="combatant-controls">
      {resource !== null && (
        <div className="token-resource">
          <span className="resource">{resource}</span>
        </div>
      )}
      {game.user.isGM && (
        <>
          <button
            type="button"
            className={cx(
              "inline-control combatant-control icon fa-solid",
              combatantState.hidden ? "fa-eye-slash active" : "fa-eye",
            )}
            data-action="toggleHidden"
            data-tooltip=""
            aria-label={localize(
              combatantState.hidden ? "COMBATANT.Show" : "COMBATANT.Hide",
            )}
          />
          <button
            type="button"
            className={cx(
              "inline-control combatant-control icon fa-solid fa-skull",
              combatantState.defeated && "active",
            )}
            data-action="toggleDefeated"
            data-tooltip=""
            aria-label={localize(
              combatantState.defeated
                ? "COMBATANT.UnmarkDefeated"
                : "COMBATANT.MarkDefeated",
            )}
          />
          {goesFirst !== null && (
            // like the two above, but ours: it changes the classic sort order
            // (applied by "Sort Combatants" and each new round)
            <button
              type="button"
              className={cx(
                "inline-control combatant-control icon fa-solid fa-bolt",
                goesFirst && "active",
              )}
              data-tooltip=""
              aria-label={getTranslated("Goes first")}
              aria-pressed={goesFirst}
              onClick={(e) => {
                e.stopPropagation();
                if (isClassicCombatant(combatant)) {
                  void combatant.update({
                    system: { goesFirst: !goesFirst },
                  });
                }
              }}
            />
          )}
        </>
      )}
      <button
        type="button"
        className="inline-control combatant-control icon fa-solid fa-bullseye-arrow"
        data-action="pingCombatant"
        data-tooltip=""
        aria-label={localize("COMBATANT.Ping")}
      />
      <div className="token-effects" data-tooltip-html={effectsTooltip}>
        {effects.map(
          (effect, i) =>
            effect.img && (
              <img
                alt={effect.name}
                key={i}
                className="token-effect"
                src={effect.img}
              />
            ),
        )}
      </div>
    </div>
  );
});
