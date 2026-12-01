import { useNavigationContext } from "@lumphammer/minirouter";
import { useState } from "react";

import * as constants from "../../constants";
import { useActorAndSettings } from "../../hooks/useActorSnapshot";
import { useItemSelector } from "../../hooks/useItemSnapshot";
import { useSettings } from "../../hooks/useSettings";
import { isPCActor } from "../../module/actors/pc";
import {
  getRebuildSpendAbilitiesIn,
  getStabilityViewIn,
  getStabilityTestDifficultyIn,
} from "../../module/actors/pcDerived";
import { rebuildDifficulty } from "../../module/bonds/rebuild";
import { rebuildBond } from "../../module/bonds/rebuildBond";
import { isBondRebuildable } from "../../module/bonds/rules";
import type { BondItem } from "../../module/items/bond";
import { isInvestigativeAbilityItem } from "../../module/items/investigativeAbility";
import { BondCapNote, getBondCapOf } from "./BondCapNote";
import { Button } from "../inputs/Button";
import { GridField } from "../inputs/GridField";
import { GridFieldStacked } from "../inputs/GridFieldStacked";
import { InputGrid } from "../inputs/InputGrid";
import { SpendButtons } from "../inputs/SpendButtons";
import { Translate } from "../Translate";
import { ItemSheetLink } from "../ItemSheetLink";
import { Callout } from "../Callout";
import { ZeroRatedWarning } from "../abilities/ZeroRatedWarning";
import type { ItemView } from "../../module/actors/pcDerived";
import { getStabilityAbilityIn } from "../../module/actors/pcDerived";
import type { SettingsView } from "../../settings/settingsView";
import {
  getZeroRatedRules,
  hasZeroRatedPenalties,
} from "../../module/zeroRated/rules";

/** The rules for testing the PC's Stability at a rating of 0, if it is */
function getStabilityZeroRatedRules(
  items: readonly ItemView[],
  s: SettingsView,
) {
  const stability = getStabilityAbilityIn(items, s);
  return stability === undefined
    ? null
    : getZeroRatedRules(
        {
          rating: stability.system.rating ?? 0,
          zeroRated: stability.system.zeroRated,
        },
        "test",
        s,
      );
}

/**
 * Rebuild a Bond between operations (Fall of DELTA GREEN, p. 128): a
 * Stability test at Difficulty 4, which can also take points from
 * Interpersonal abilities. A nested panel on the Bond's sheet, for ordinary
 * Bonds that aren't broken.
 */
export const RebuildBondPanel = ({ bond }: { bond: BondItem }) => {
  const { navigate } = useNavigationContext();
  const [stabilitySpend, setStabilitySpend] = useState(0);
  // points to spend from each ability, by id
  const [abilitySpends, setAbilitySpends] = useState<Record<string, number>>(
    {},
  );

  const rebuildCategory = useSettings((s) => s.bondRebuildSpendCategory);
  const view = useItemSelector(bond, ({ name, system }) => ({
    name,
    isRebuildable: isBondRebuildable(system),
  }));
  // the PC's: the spend rows show other items' pools
  const pc = useActorAndSettings(bond.actor, (actor, settings) => {
    if (actor?.type !== constants.pc) return null;
    // rebuilding is a test by choice, so a zero-rated Stability follows the
    // rules for tests
    const zeroRated = getStabilityZeroRatedRules(actor.items, settings);
    return {
      stability: getStabilityViewIn(actor.items, settings),
      zeroRated,
      abilities: getRebuildSpendAbilitiesIn(actor.items, settings).map(
        (ability) => ({ id: ability._id ?? "", pool: ability.system.pool }),
      ),
      difficulty:
        getStabilityTestDifficultyIn(actor, rebuildDifficulty, settings) +
        (zeroRated?.difficultyModifier ?? 0),
      bondCap: getBondCapOf(actor, settings),
    };
  });
  if (pc === null || pc.stability === null || !view.isRebuildable) {
    return null;
  }
  const { stability, abilities } = pc;
  // the live documents, for links and to spend from
  const actor = bond.actor;
  const liveStability = actor?.items.get(stability.id);

  const onRebuild = async () => {
    const actor = bond.actor;
    if (!isPCActor(actor)) return;
    await rebuildBond(actor, bond, {
      stability: stabilitySpend,
      abilities: abilities.flatMap(({ id }) => {
        const ability = actor.items.get(id);
        return isInvestigativeAbilityItem(ability)
          ? [{ ability, spend: abilitySpends[id] ?? 0 }]
          : [];
      }),
    });
    setStabilitySpend(0);
    setAbilitySpends({});
    // the result is in chat, and the Bond's points on the sheet
    navigate("here", "up");
  };

  return (
    <div data-testid="rebuild-bond-panel">
      <h2>
        <Translate values={{ BondName: view.name }}>
          RebuildingBondWithBondName
        </Translate>
      </h2>
      {/* outside the grid: spanning it, its width would squash the labels */}
      <p>
        <Translate
          values={{
            AbilityName: stability.name,
            Difficulty: String(pc.difficulty),
            Category: rebuildCategory,
          }}
        >
          RebuildBondHint
        </Translate>
      </p>
      <BondCapNote {...pc.bondCap} />
      <InputGrid>
        {/* noLabel: a label would pass clicks on the link to the buttons */}
        <GridField
          label={
            liveStability ? (
              <ItemSheetLink item={liveStability} />
            ) : (
              stability.name
            )
          }
          noLabel
        >
          <SpendButtons
            value={stabilitySpend}
            onChange={setStabilitySpend}
            max={stability.pool}
            disabled={stability.pool <= 0}
          />
        </GridField>
        {abilities.map((ability) => {
          const live = actor?.items.get(ability.id);
          return (
            <GridField
              key={ability.id}
              label={live && <ItemSheetLink item={live} />}
              noLabel
            >
              <SpendButtons
                value={abilitySpends[ability.id] ?? 0}
                onChange={(spend) => {
                  setAbilitySpends((current) => ({
                    ...current,
                    [ability.id]: spend,
                  }));
                }}
                max={ability.pool}
                // listed even when spent, so it's clear it's empty
                disabled={ability.pool <= 0}
              />
            </GridField>
          );
        })}
        <GridFieldStacked>
          <Button
            kind="cta"
            onClick={onRebuild}
            disabled={pc.zeroRated?.needsRating === true}
          >
            <Translate>Rebuild Bond</Translate> <i className="fa fa-dice" />
          </Button>
        </GridFieldStacked>
        {pc.zeroRated?.needsRating && (
          <GridFieldStacked>
            <div data-testid="needs-a-rating">
              <Callout tone="danger">
                <Translate values={{ AbilityName: stability.name }}>
                  NeedsARatingToTest
                </Translate>
              </Callout>
            </div>
          </GridFieldStacked>
        )}
        {hasZeroRatedPenalties(pc.zeroRated) && (
          <GridFieldStacked>
            <ZeroRatedWarning rules={pc.zeroRated} use="test" />
          </GridFieldStacked>
        )}
      </InputGrid>
    </div>
  );
};

RebuildBondPanel.displayName = "RebuildBondPanel";
