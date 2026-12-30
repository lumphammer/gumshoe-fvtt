import { memo, useCallback, useState } from "react";

import { Callout } from "../Callout";
import { confirmADoodleDo } from "../../functions/confirmADoodleDo";
import { assertGame } from "../../functions/isGame";
import { useActorSnapshot } from "../../hooks/useActorSnapshot";
import type { ItemSnapshot } from "../../hooks/useItemSnapshot";
import { useSettings } from "../../hooks/useSettings";
import { useSystemMethods } from "../../hooks/useSystemMethods";
import { getGeneralAbilityNamesIn } from "../../module/items/findGeneralAbility";
import type { WeaponItem } from "../../module/items/weapon";
import { AsyncNumberInput } from "../inputs/AsyncNumberInput";
import { Button } from "../inputs/Button";
import { GridField } from "../inputs/GridField";
import { InputGrid } from "../inputs/InputGrid";
import { OtherableDropDown } from "../inputs/OtherableDropDown";
import { Select } from "../inputs/Select";
import { Toggle } from "../inputs/Toggle";
import { Translate } from "../Translate";
import { WeaponLethalityField } from "./WeaponLethalityField";
import { WeaponRange, WeaponRangeHeadings } from "./WeaponRangeConfig";
import { getTranslated } from "../../functions/getTranslated";
import { runsOutOnOne } from "../../module/attacks/emptyGunRules";
import { getAutofireRules } from "../../module/attacks/marginAutofire";
import type { WeaponFireModes } from "../../module/attacks/rules";
import { weaponFireModesValues } from "../../module/attacks/rules";
import { css } from "../../styled-system/css";

const weaponFireModesText: Record<WeaponFireModes, string> = {
  single: "WeaponFireModesSingle",
  selective: "WeaponFireModesSelective",
  alwaysAuto: "WeaponFireModesAlwaysAuto",
};

interface WeaponConfigProps {
  /** Only to write through: read from `weapon`. */
  item: WeaponItem;
  weapon: ItemSnapshot<"weapon">;
}

export const WeaponConfig = memo(function WeaponConfig({
  item,
  weapon,
}: WeaponConfigProps) {
  const system = weapon.system;
  const methods = useSystemMethods(item);
  const generalAbilityNames = useActorSnapshot(item.actor, (actor) =>
    actor ? getGeneralAbilityNamesIn(actor.items) : undefined,
  );
  const settings = useSettings((s) => ({
    combatAbilities: s.combatAbilities,
    useDamageApplication: s.useDamageApplication,
    useGunfireOnHumans: s.useGunfireOnHumans,
    useLethalityAndAutofire: s.useLethalityAndAutofire,
    useMarginAutofire: s.useMarginAutofire,
    useEmptyGuns: s.useEmptyGuns,
    useTwoPistols: s.useTwoPistols,
    useExtendedRange: s.useExtendedRange,
    useCalledShots: s.useCalledShots,
  }));

  // guns which run out on a 1 don't count ammo (a burst still shares it out)
  const emptyOnOne = runsOutOnOne(system, settings);

  const onClickDelete = useCallback(async () => {
    assertGame(game);
    const message = item.actor
      ? "DeleteActorNamesEquipmentName"
      : "DeleteEquipmentName";

    const aye = await confirmADoodleDo({
      message,
      confirmText: "Delete",
      cancelText: "Cancel",
      confirmIconClass: "fa-trash",
      values: {
        ActorName: item.actor?.name ?? "",
        EquipmentName: item.name ?? "",
      },
      resolveFalseOnCancel: true,
    });
    if (aye) {
      await item.delete();
    }
  }, [item]);

  const validCombatAbilities = settings.combatAbilities;
  const useDamageApplication = settings.useDamageApplication;
  // called shots do no more damage with a gun at point blank, and only guns
  // run out on a 1
  const showGunfire =
    settings.useEmptyGuns ||
    (useDamageApplication && settings.useGunfireOnHumans) ||
    settings.useCalledShots;
  const autofireRules = getAutofireRules(settings);
  const showLethality = autofireRules === "lethality";
  const showFireModes = autofireRules !== "none";
  const fireModes = system.fireModes;
  // a weapon can have Extended range or spends with the settings off (from a
  // pack, or another world): show them, so they can be taken off
  const hasSpends = [
    system.isPointBlank && system.pointBlankSpend,
    system.isCloseRange && system.closeRangeSpend,
    system.isNearRange && system.nearRangeSpend,
    system.isLongRange && system.longRangeSpend,
    system.isExtendedRange && system.extendedRangeSpend,
  ].some((spend) => spend !== false && spend > 0);
  // once shown, they stay while the config is open, so taking a spend down
  // to 0 (or Extended range off) doesn't snatch the input away mid-click
  const [keepExtendedRange, setKeepExtendedRange] = useState(
    system.isExtendedRange,
  );
  if (system.isExtendedRange && !keepExtendedRange) {
    setKeepExtendedRange(true);
  }
  const [keepSpends, setKeepSpends] = useState(hasSpends);
  if (hasSpends && !keepSpends) {
    setKeepSpends(true);
  }
  const showExtendedRange = settings.useExtendedRange || keepExtendedRange;
  const showSpends = settings.useExtendedRange || keepSpends;

  return (
    <InputGrid>
      <GridField label="Cost">
        <AsyncNumberInput
          min={0}
          value={system.cost}
          onChange={methods.setCost}
        />
      </GridField>

      <GridField label="Initiative">
        <OtherableDropDown
          value={system.ability}
          onChange={methods.setAbility}
          pickerValues={validCombatAbilities}
          validValues={generalAbilityNames}
          className={css({ marginBottom: "0.3em" })}
        />
      </GridField>
      <GridField label="Base Damage">
        <AsyncNumberInput value={system.damage} onChange={methods.setDamage} />
      </GridField>
      {showFireModes && (
        <GridField label="Fire modes">
          <Select
            value={fireModes}
            onChange={(e) => {
              void methods.setFireModes(
                e.currentTarget.value as WeaponFireModes,
              );
            }}
            className={css({ width: "100%" })}
          >
            {weaponFireModesValues.map((value) => (
              <option key={value} value={value}>
                {getTranslated(weaponFireModesText[value])}
              </option>
            ))}
          </Select>
        </GridField>
      )}
      {autofireRules === "margin" && fireModes !== "single" && (
        <GridField label="Full-auto points">
          <AsyncNumberInput
            min={0}
            integer
            value={system.fullAutoPool}
            onChange={methods.setFullAutoPool}
          />
        </GridField>
      )}
      {showLethality && (
        <WeaponLethalityField
          lethality={system.lethality}
          setLethality={methods.setLethality}
        />
      )}
      {showGunfire && (
        <GridField label="Gunfire?">
          <Toggle checked={system.isGunfire} onChange={methods.setIsGunfire} />
        </GridField>
      )}
      {settings.useTwoPistols && (
        <GridField label="Pistol?">
          <Toggle checked={system.isPistol} onChange={methods.setIsPistol} />
        </GridField>
      )}
      {showSpends && <WeaponRangeHeadings />}
      <WeaponRange
        label="Point Blank"
        damage={system.pointBlankDamage ?? 0}
        enabled={system.isPointBlank}
        setDamage={methods.setPointBlankDamage}
        setEnabled={methods.setIsPointBlank}
        {...(showSpends && {
          spend: system.pointBlankSpend,
          setSpend: methods.setPointBlankSpend,
        })}
      />
      <WeaponRange
        label="Close range"
        damage={system.closeRangeDamage ?? 0}
        enabled={system.isCloseRange}
        setDamage={methods.setCloseRangeDamage}
        setEnabled={methods.setIsCloseRange}
        {...(showSpends && {
          spend: system.closeRangeSpend,
          setSpend: methods.setCloseRangeSpend,
        })}
      />
      <WeaponRange
        label="Near range"
        damage={system.nearRangeDamage ?? 0}
        enabled={system.isNearRange}
        setDamage={methods.setNearRangeDamage}
        setEnabled={methods.setIsNearRange}
        {...(showSpends && {
          spend: system.nearRangeSpend,
          setSpend: methods.setNearRangeSpend,
        })}
      />
      <WeaponRange
        label="Long range"
        damage={system.longRangeDamage ?? 0}
        enabled={system.isLongRange}
        setDamage={methods.setLongRangeDamage}
        setEnabled={methods.setIsLongRange}
        {...(showSpends && {
          spend: system.longRangeSpend,
          setSpend: methods.setLongRangeSpend,
        })}
      />
      {showExtendedRange && (
        <WeaponRange
          label="Extended range"
          damage={system.extendedRangeDamage}
          enabled={system.isExtendedRange}
          setDamage={methods.setExtendedRangeDamage}
          setEnabled={methods.setIsExtendedRange}
          {...(showSpends && {
            spend: system.extendedRangeSpend,
            setSpend: methods.setExtendedRangeSpend,
          })}
        />
      )}
      {!settings.useExtendedRange && (system.isExtendedRange || hasSpends) && (
        <GridField noLabel>
          <Callout tone="warning">
            <Translate>ExtendedRangeIsOff</Translate>
          </Callout>
        </GridField>
      )}
      <GridField label="Uses ammo?">
        <Toggle checked={system.usesAmmo} onChange={methods.setUsesAmmo} />
      </GridField>
      {system.usesAmmo && (
        <>
          {!emptyOnOne && (
            <>
              <GridField label="Ammo capacity">
                <AsyncNumberInput
                  min={0}
                  value={system.ammo.max}
                  onChange={methods.setAmmoMax}
                />
              </GridField>
              <GridField label="Ammo per attack">
                <AsyncNumberInput
                  min={0}
                  value={system.ammoPerShot}
                  onChange={methods.setAmmoPerShot}
                />
              </GridField>
            </>
          )}
          {showLethality && fireModes === "selective" && (
            <GridField label="Ammo per burst">
              <AsyncNumberInput
                min={1}
                integer
                value={system.ammoPerBurst}
                onChange={methods.setAmmoPerBurst}
              />
            </GridField>
          )}
          {showLethality && !emptyOnOne && fireModes !== "single" && (
            <GridField label="Ammo per full-auto">
              <AsyncNumberInput
                min={0}
                value={system.ammoPerFullAuto}
                onChange={methods.setAmmoPerFullAuto}
              />
            </GridField>
          )}
        </>
      )}
      <GridField label="Delete">
        <Button onClick={onClickDelete}>
          <Translate>Delete</Translate>
        </Button>
      </GridField>
    </InputGrid>
  );
});
