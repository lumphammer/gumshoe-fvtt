import type { FireMode } from "../../module/attacks/rules";
import type { WeaponModel } from "../../module/items/weapon";

type WeaponAmmoSystem = Pick<
  WeaponModel,
  | "usesAmmo"
  | "ammo"
  | "loadState"
  | "ammoPerShot"
  | "ammoPerBurst"
  | "ammoPerFullAuto"
>;

/**
 * How many rounds an attack in this fire mode uses. With `marginAutofire`
 * (Trail of Cthulhu's), full-auto takes whatever's left (PG p. 96).
 */
export function getAmmoCost(
  weapon: WeaponAmmoSystem,
  fireMode: FireMode = "single",
  marginAutofire = false,
): number {
  if (marginAutofire) return weapon.ammo.value;
  switch (fireMode) {
    case "single":
      return weapon.ammoPerShot;
    case "burst":
      return weapon.ammoPerBurst;
    case "fullAuto":
      return weapon.ammoPerFullAuto;
  }
}

/**
 * Whether the weapon has enough ammo for an attack in this fire mode. Weapons
 * which don't count ammo always do - which is the default in Fall of DELTA
 * GREEN, where you reload when it's dramatic (p. 096). Guns which run out on a
 * 1 (`emptyOnOne`: see `runsOutOnOne`) do until they're found empty.
 */
export function hasAmmoFor(
  weapon: WeaponAmmoSystem,
  fireMode: FireMode = "single",
  marginAutofire = false,
  emptyOnOne = false,
): boolean {
  if (!weapon.usesAmmo) return true;
  if (emptyOnOne) return weapon.loadState !== "empty";
  return (
    weapon.ammo.value > 0 &&
    weapon.ammo.value >= getAmmoCost(weapon, fireMode, marginAutofire)
  );
}

export const consumeWeaponAmmo = async (
  weapon: WeaponAmmoSystem & Pick<WeaponModel, "setAmmo">,
  fireMode: FireMode = "single",
  marginAutofire = false,
) => {
  if (!weapon.usesAmmo) {
    return;
  }
  await weapon.setAmmo(
    Math.max(
      0,
      weapon.ammo.value - getAmmoCost(weapon, fireMode, marginAutofire),
    ),
  );
};
