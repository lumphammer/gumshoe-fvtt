import { memo } from "react";

import { getTranslated } from "../../functions/getTranslated";
import { useItemSelector } from "../../hooks/useItemSnapshot";
import { useSystemMethods } from "../../hooks/useSystemMethods";
import { useSettings } from "../../hooks/useSettings";
import { runsOutOnOne } from "../../module/attacks/emptyGunRules";
import type { WeaponItem } from "../../module/items/weapon";
import { AsyncNumberInput } from "../inputs/AsyncNumberInput";
import { Button } from "../inputs/Button";
import { GridField } from "../inputs/GridField";
import { Translate } from "../Translate";
import { LoadStateSelect } from "./LoadStateSelect";
import { css } from "../../styled-system/css";

type WeaponAmmoFieldProps = {
  /** only to write through: it reads its own snapshot */
  weapon: WeaponItem;
};

/**
 * A weapon's ammo, and its Reload button, for an `InputGrid`; nothing if it
 * doesn't use ammo. In the attack panel, and on the sheet of a weapon that
 * isn't on an actor (which has no attack panel, but can still be loaded).
 */
export const WeaponAmmoField = memo(function WeaponAmmoField({
  weapon,
}: WeaponAmmoFieldProps) {
  const system = useItemSelector(weapon, (snapshot) => ({
    usesAmmo: snapshot.system.usesAmmo,
    isGunfire: snapshot.system.isGunfire,
    ammo: snapshot.system.ammo,
    loadState: snapshot.system.loadState,
  }));
  const { usesAmmo, ammo } = system;
  const useEmptyGuns = useSettings((s) => s.useEmptyGuns);
  const emptyOnOne = runsOutOnOne(system, { useEmptyGuns });
  const { setAmmo, setLoadState, reload } = useSystemMethods(weapon);

  if (!usesAmmo) {
    return null;
  }

  return (
    <GridField
      label={
        emptyOnOne
          ? getTranslated("Ammo")
          : `${getTranslated("Ammo")}/${ammo.max}:`
      }
      noTranslate
    >
      <div
        className={css({
          display: "flex",
          flexDirection: "row",
        })}
      >
        {emptyOnOne ? (
          <LoadStateSelect
            className={css({ flex: "[1]" })}
            value={system.loadState}
            onChange={setLoadState}
          />
        ) : (
          <AsyncNumberInput
            className={css({ flex: "[1]" })}
            min={0}
            max={ammo.max}
            value={ammo.value}
            onChange={setAmmo}
          />
        )}
        <Button
          className={css({
            flexBasis: "min-content",
            flex: "[0]",
            lineHeight: "inherit",
          })}
          onClick={reload}
        >
          <Translate>Reload</Translate>
        </Button>
      </div>
    </GridField>
  );
});
