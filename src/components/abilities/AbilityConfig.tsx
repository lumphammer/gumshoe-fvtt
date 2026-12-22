import type { ChangeEvent } from "react";
import { memo, useCallback, useState } from "react";

import { confirmADoodleDo } from "../../functions/confirmADoodleDo";
import { getTranslated } from "../../functions/getTranslated";
import { useIsEditable } from "../../hooks/useIsEditable";
import { useIsGM } from "../../hooks/useIsGM";
import { useSettings } from "../../hooks/useSettings";
import { useSystemMethods } from "../../hooks/useSystemMethods";
import type { AbilitySnapshot } from "../../module/items/abilitySnapshots";
import {
  isGeneralAbilitySnapshot,
  isInvestigativeAbilitySnapshot,
} from "../../module/items/abilitySnapshots";
import type { AbilityItem } from "../../module/items/exports";
import type { GeneralAbilityItem } from "../../module/items/generalAbility";
import type { InvestigativeAbilityItem } from "../../module/items/investigativeAbility";
import type { MwRefreshGroup, SpecialitiesMode } from "../../types";
import { AsyncNumberInput } from "../inputs/AsyncNumberInput";
import { AsyncTextInput } from "../inputs/AsyncTextInput";
import { OtherableDropDown } from "../inputs/OtherableDropDown";
import { useActorSnapshot } from "../../hooks/useActorSnapshot";
import { getGeneralAbilityNamesIn } from "../../module/items/findGeneralAbility";
import { Button } from "../inputs/Button";
import { GridField } from "../inputs/GridField";
import { InputGrid } from "../inputs/InputGrid";
import { Select } from "../inputs/Select";
import { Toggle } from "../inputs/Toggle";
import { Translate } from "../Translate";
import { SituationalModifiersEditor } from "./SituationalModifiersEditor";
import { UnlocksEditor } from "./UnlocksEditor";
import { ZeroRatedRulesFields } from "./ZeroRatedRulesFields";
import { select } from "../../styled-system/recipes";
import { css, cx } from "../../styled-system/css";

interface AbilityConfigProps {
  /** Only to write through: read from `ability`. */
  item: AbilityItem;
  ability: AbilitySnapshot;
}

export const AbilityConfig = memo(function AbilityConfig({
  item,
  ability,
}: AbilityConfigProps) {
  const isEditable = useIsEditable();
  const isGM = useIsGM();
  const isGeneral = isGeneralAbilitySnapshot(ability);
  const system = ability.system;
  const methods = useSystemMethods(item);
  // the general and investigative abilities' own setters
  const generalMethods = useSystemMethods(item as GeneralAbilityItem);
  const investigativeMethods = useSystemMethods(
    item as InvestigativeAbilityItem,
  );
  const settings = useSettings((s) => ({
    useNpcCombatBonuses: s.useNpcCombatBonuses,
    useMwStyleAbilities: s.useMwStyleAbilities,
    useExhaustion: s.useExhaustion,
    pcStats: Object.entries(s.pcStats).map(([id, stat]) => ({
      id,
      name: stat.name,
    })),
    categories: (isGeneral
      ? s.generalAbilityCategories
      : s.investigativeAbilityCategories
    ).map(({ name }) => name),
  }));

  // what could power this ability, or be restored by it: the actor's other general abilities
  const actorAbilityNames = useActorSnapshot(item.actor, (actor) =>
    actor ? getGeneralAbilityNamesIn(actor.items) : undefined,
  );
  const poweringNames = [
    "",
    ...(actorAbilityNames ?? []).filter((name) => name !== ability.name),
  ];

  const onClickDelete = useCallback(() => {
    const message = item.actor
      ? 'Delete {ActorName}\'s "{AbilityName}" ability?'
      : 'Delete the "{AbilityName}" ability?';

    void confirmADoodleDo({
      message,
      confirmText: "Delete",
      cancelText: "Cancel",
      confirmIconClass: "fa-trash",
      resolveFalseOnCancel: true,
      values: {
        ActorName: item.actor?.name ?? "",
        AbilityName: item.name ?? "",
      },
    }).then((yes) => {
      if (yes) {
        void item.delete();
      }
    });
  }, [item]);

  const categories = settings.categories;

  const isRealCategory = categories.includes(system.categoryId);
  const [showCustomField, setShowCustomField] = useState(!isRealCategory);
  const [selectCustomOption, setSelectCustomOption] = useState(!isRealCategory);

  const { setCategoryId } = methods;
  const onChangeCategory = useCallback(
    (e: ChangeEvent<HTMLSelectElement>) => {
      const value = e.currentTarget.value;
      if (value === "") {
        setShowCustomField(true);
        setSelectCustomOption(true);
      } else {
        setSelectCustomOption(false);
        void setCategoryId(e.currentTarget.value);
      }
    },
    [setCategoryId],
  );

  const selectedCat = selectCustomOption ? "" : system.categoryId;

  return (
    <InputGrid>
      <GridField label="Category">
        <div
          className={css({
            display: "flex",
            flexDirection: "row",
          })}
        >
          <div>
            <select
              className={cx(
                select(),
                css({
                  lineHeight: "inherit",
                  height: "inherit",
                }),
              )}
              disabled={!isEditable}
              value={selectedCat}
              onChange={onChangeCategory}
            >
              {categories.map((cat) => (
                <option key={cat}>{cat}</option>
              ))}
              <option value="">Custom</option>
            </select>
          </div>
          <div
            className={css({
              flex: "[1]",
            })}
          >
            {showCustomField && (
              <AsyncTextInput
                value={ability.system.categoryId}
                onChange={methods.setCategoryId}
              />
            )}
          </div>
        </div>
      </GridField>
      <GridField label="Min">
        <AsyncNumberInput
          max={ability.system.max}
          value={ability.system.min}
          onChange={methods.setMin}
        />
      </GridField>
      <GridField label="Max">
        <AsyncNumberInput
          min={ability.system.min}
          value={ability.system.max}
          onChange={methods.setMax}
        />
      </GridField>
      {settings.useNpcCombatBonuses && isGeneralAbilitySnapshot(ability) && (
        <>
          <GridField label="Combat bonus">
            <AsyncNumberInput
              value={ability.system.combatBonus}
              onChange={generalMethods.setCombatBonus}
            />
          </GridField>
          <GridField label="Damage bonus">
            <AsyncNumberInput
              value={ability.system.damageBonus}
              onChange={generalMethods.setDamageBonus}
            />
          </GridField>
        </>
      )}
      <GridField label="Has Specialities?">
        <Toggle
          checked={ability.system.hasSpecialities}
          onChange={(t) => {
            void methods.setHasSpecialities(t);
          }}
        />
      </GridField>
      {ability.system.hasSpecialities && (
        <GridField label="Specialities Mode">
          <Select
            value={ability.system.specialitiesMode}
            onChange={(t) => {
              void methods.setSpecialitiesMode(
                t.currentTarget.value as SpecialitiesMode,
              );
            }}
          >
            <option value="one">{getTranslated("One per rank")}</option>
            <option value="twoThreeFour">
              {getTranslated("+2/+3/+4 per rank")}
            </option>
          </Select>
        </GridField>
      )}
      <GridField label="Occupational?">
        <Toggle
          checked={ability.system.occupational}
          onChange={methods.setOccupational}
        />
      </GridField>
      {isGeneralAbilitySnapshot(ability) && (
        <GridField label="Can be investigative?">
          <Toggle
            checked={ability.system.canBeInvestigative}
            onChange={generalMethods.setCanBeInvestigative}
          />
        </GridField>
      )}
      <GridField label="Show tracker?">
        <Toggle
          checked={ability.system.showTracker}
          onChange={methods.setShowTracker}
        />
      </GridField>
      <GridField label="Exclude from general refresh?">
        <Toggle
          checked={ability.system.excludeFromGeneralRefresh}
          onChange={methods.setExcludeFromGeneralRefresh}
        />
      </GridField>
      <GridField label="Include in 24h refresh?">
        <Toggle
          checked={ability.system.refreshesDaily}
          onChange={methods.setRefreshesDaily}
        />
      </GridField>
      {isInvestigativeAbilitySnapshot(ability) && (
        <GridField label="Hide if zero-rated?">
          <Toggle
            checked={ability.system.hideIfZeroRated}
            onChange={investigativeMethods.setHideIfZeroRated}
          />
        </GridField>
      )}
      {isGeneralAbilitySnapshot(ability) && (
        <>
          <GridField label="Use the world's rules when zero-rated?">
            <Toggle
              checked={ability.system.zeroRated.useWorldRules}
              onChange={(useWorldRules) =>
                generalMethods.setZeroRated({ useWorldRules })
              }
            />
          </GridField>
          {!ability.system.zeroRated.useWorldRules && (
            <ZeroRatedRulesFields
              rules={ability.system.zeroRated}
              onChange={generalMethods.setZeroRated}
              rulesFor="ability"
            />
          )}
        </>
      )}
      {isGeneralAbilitySnapshot(ability) && (
        <GridField label="Goes first in combat?">
          <Toggle
            checked={ability.system.goesFirstInCombat}
            onChange={generalMethods.setGoesFirstInCombat}
          />
        </GridField>
      )}
      {isGeneralAbilitySnapshot(ability) && (
        <GridField label="IsAPushPool">
          <Toggle
            checked={ability.system.isPushPool}
            onChange={generalMethods.setIsPushPool}
          />
        </GridField>
      )}
      {/* Moribund World's tests don't have Difficulties like these */}
      {!settings.useMwStyleAbilities && isGeneralAbilitySnapshot(ability) && (
        <GridField label="Always secret difficulty?">
          {/* it keeps something from players, so it's the GM's to change */}
          <Toggle
            checked={ability.system.alwaysHideDifficulty}
            onChange={generalMethods.setAlwaysHideDifficulty}
            disabled={!isGM}
          />
        </GridField>
      )}
      {/* e.g. Pillars of Sanity: one for each 3 points of its rating */}
      {!settings.useMwStyleAbilities && isGeneralAbilitySnapshot(ability) && (
        <GridField
          label="What its rating supports"
          labelTitle={getTranslated("WhatItsRatingSupportsHint")}
        >
          <AsyncTextInput
            value={ability.system.supports.label}
            placeholder={getTranslated("SupportsPlaceholder")}
            onChange={(label) => generalMethods.setSupports({ label })}
          />
        </GridField>
      )}
      {!settings.useMwStyleAbilities &&
        isGeneralAbilitySnapshot(ability) &&
        ability.system.supports.label !== "" && (
          <>
            <GridField
              label="Lost when the rating drops?"
              labelTitle={getTranslated("LostWhenTheRatingDropsHint")}
            >
              <Toggle
                checked={ability.system.supports.loseOnRatingDrop}
                onChange={(loseOnRatingDrop) => {
                  void generalMethods.setSupports({ loseOnRatingDrop });
                }}
              />
            </GridField>
            {ability.system.supports.loseOnRatingDrop && (
              <GridField label="Stat raised for each one lost">
                <Select
                  value={ability.system.supports.lossStat}
                  onChange={(e) => {
                    void generalMethods.setSupports({
                      lossStat: e.currentTarget.value,
                    });
                  }}
                >
                  <option value="">{getTranslated("None")}</option>
                  {settings.pcStats.map(({ id, name }) => (
                    <option key={id} value={id}>
                      {name}
                    </option>
                  ))}
                </Select>
              </GridField>
            )}
          </>
        )}
      {/* Moribund World's tests don't spend points on the roll */}
      {!settings.useMwStyleAbilities && isGeneralAbilitySnapshot(ability) && (
        <GridField label="Each point spent adds">
          <AsyncNumberInput
            min={1}
            value={ability.system.rollPerPoint}
            onChange={generalMethods.setRollPerPoint}
          />
        </GridField>
      )}
      {isGeneralAbilitySnapshot(ability) && (
        <GridField label="Powered by">
          <OtherableDropDown
            value={ability.system.poweredBy}
            onChange={generalMethods.setPoweredBy}
            pickerValues={poweringNames}
            // an ability not on an actor has nothing to check against
            validValues={actorAbilityNames && poweringNames}
          />
        </GridField>
      )}
      {isGeneralAbilitySnapshot(ability) && ability.system.poweredBy !== "" && (
        <GridField label="Activation cost">
          <AsyncNumberInput
            min={0}
            value={ability.system.activationCost}
            onChange={generalMethods.setActivationCost}
          />
        </GridField>
      )}
      {isGeneralAbilitySnapshot(ability) && (
        <GridField label="Restores another pool">
          <OtherableDropDown
            value={ability.system.healing.pool}
            onChange={(pool) => void generalMethods.setHealing({ pool })}
            pickerValues={poweringNames}
            validValues={actorAbilityNames && poweringNames}
          />
        </GridField>
      )}
      {isGeneralAbilitySnapshot(ability) &&
        ability.system.healing.pool !== "" && (
          <>
            <GridField label="Points restored per point">
              <AsyncNumberInput
                min={0}
                value={ability.system.healing.perPoint}
                onChange={(perPoint) => generalMethods.setHealing({ perPoint })}
              />
            </GridField>
            <GridField label="Points restored per point on yourself">
              <AsyncNumberInput
                min={0}
                value={ability.system.healing.perPointSelf}
                onChange={(perPointSelf) =>
                  generalMethods.setHealing({ perPointSelf })
                }
              />
            </GridField>
            <GridField label="Cost to stabilise or restore lucidity">
              <AsyncNumberInput
                min={0}
                value={ability.system.healing.steadyCost}
                onChange={(steadyCost) =>
                  generalMethods.setHealing({ steadyCost })
                }
              />
            </GridField>
          </>
        )}
      {settings.useExhaustion && isGeneralAbilitySnapshot(ability) && (
        <GridField label="Exhausts its owner at 0?">
          <Toggle
            checked={ability.system.exhaustsAtZero}
            onChange={generalMethods.setExhaustsAtZero}
          />
        </GridField>
      )}
      <GridField label="AllowPoolToExceedRating">
        <Toggle
          checked={ability.system.allowPoolToExceedRating}
          onChange={methods.setAllowPoolToExceedRating}
        />
      </GridField>
      {isGeneralAbilitySnapshot(ability) && (
        <GridField
          label="Link to resource?"
          className={css({
            display: "flex",
            flexDirection: "row",
            gap: "0.5em",
          })}
        >
          <Toggle
            checked={ability.system.linkToResource}
            onChange={generalMethods.setLinkToResource}
          />
          {ability.system.linkToResource && (
            <AsyncTextInput
              value={ability.system.resourceId ?? ""}
              onChange={generalMethods.setResourceId}
            />
          )}
        </GridField>
      )}
      {isInvestigativeAbilitySnapshot(ability) && (
        <GridField label="IsQuickShock">
          <Toggle
            checked={ability.system.isQuickShock}
            onChange={investigativeMethods.setIsQuickShock}
          />
        </GridField>
      )}

      {settings.useMwStyleAbilities && isGeneralAbilitySnapshot(ability) && (
        <GridField label="Refresh group">
          <Select
            value={ability.system.mwRefreshGroup}
            onChange={(e) => {
              void generalMethods.setMwRefreshGroup(
                Number(e.currentTarget.value) as MwRefreshGroup,
              );
            }}
          >
            <option value="2">{getTranslated("XHours", { x: "2" })}</option>
            <option value="4">{getTranslated("XHours", { x: "4" })}</option>
            <option value="8">{getTranslated("XHours", { x: "8" })}</option>
          </Select>
        </GridField>
      )}
      <GridField label="Unlocks">
        <UnlocksEditor item={item} unlocks={system.unlocks} />
      </GridField>
      <GridField label="Situational Modifiers">
        <SituationalModifiersEditor
          item={item}
          situationalModifiers={system.situationalModifiers}
        />
      </GridField>
      <GridField label="Delete ability">
        <Button
          onClick={onClickDelete}
          className={css({
            margin: 0,
          })}
        >
          <Translate>Delete</Translate>
        </Button>
      </GridField>
    </InputGrid>
  );
});
