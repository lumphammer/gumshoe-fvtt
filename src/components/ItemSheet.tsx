import { css } from "../styled-system/css";
import { useActorTheme } from "../hooks/useActorTheme";
import { useItemSheetContext } from "../hooks/useSheetContexts";
import { useSheetPermissions } from "../hooks/useSheetPermissions";
import { SheetPermissionsContext } from "../hooks/useIsEditable";
import { isBondItem } from "../module/items/bond";
import { isNetworkContactItem } from "../module/items/networkContact";
import { isDedicatedPoolItem } from "../module/items/dedicatedPool";
import { isCardItem } from "../module/items/card";
import { isEquipmentItem } from "../module/items/equipment";
import { isAbilityItem } from "../module/items/exports";
import { isDisorderItem } from "../module/items/disorder";
import { isMwItem } from "../module/items/mwItem";
import { isPersonalDetailItem } from "../module/items/personalDetail";
import { isWeaponItem } from "../module/items/weapon";
import { AbilitySheet } from "./abilities/AbilitySheet";
import { BondSheet } from "./bonds/BondSheet";
import { NetworkContactSheet } from "./contacts/NetworkContactSheet";
import { CardSheet } from "./cards/CardSheet";
import { CSSReset } from "./CSSReset";
import { DedicatedPoolSheet } from "./dedicatedPools/DedicatedPoolSheet";
import { EquipmentSheet } from "./equipment/EquipmentSheet";
import { MwItemSheet } from "./equipment/MwItemSheet";
import { WeaponSheet } from "./equipment/WeaponSheet";
import { NotesTypeContext } from "./NotesTypeContext";
import { PersonalDetailSheet } from "./personalDetails/PersonalDetailSheet";
import { DisorderSheet } from "./psyche/DisorderSheet";
import { isSupportItem } from "./psyche/SupportRow";
import { SupportSheet } from "./psyche/SupportSheet";
import { ThrowError } from "./ThrowError";

/**
 * We only register one "Item" sheet with foundry and then dispatch based on
 * type here.
 *
 * Every sheet below reads its item (and anything else it shows) through
 * snapshots, so Foundry's renders don't reach React (the sheet class passes
 * `rerenderOnFoundryRender: false`). The theme follows the owner's.
 */
export const ItemSheet = () => {
  const { item } = useItemSheetContext();
  const permissions = useSheetPermissions(item);
  const theme = useActorTheme(item.actor);

  const className =
    isAbilityItem(item) || isMwItem(item)
      ? css({ position: "absolute", inset: 0 })
      : css({ position: "relative" });

  return (
    <CSSReset theme={theme} sheet="item" className={className} clearsTitlebar>
      <SheetPermissionsContext value={permissions}>
        <NotesTypeContext.Provider value="itemNote">
          {isAbilityItem(item) ? (
            <AbilitySheet />
          ) : isEquipmentItem(item) ? (
            <EquipmentSheet />
          ) : isWeaponItem(item) ? (
            <WeaponSheet />
          ) : isMwItem(item) ? (
            <MwItemSheet />
          ) : isPersonalDetailItem(item) ? (
            <PersonalDetailSheet />
          ) : isCardItem(item) ? (
            <CardSheet />
          ) : isBondItem(item) ? (
            <BondSheet />
          ) : isNetworkContactItem(item) ? (
            <NetworkContactSheet />
          ) : isDedicatedPoolItem(item) ? (
            <DedicatedPoolSheet />
          ) : isSupportItem(item) ? (
            <SupportSheet />
          ) : isDisorderItem(item) ? (
            <DisorderSheet />
          ) : (
            <ThrowError
              message={`No sheet defined for item type ${item.type}`}
            />
          )}
        </NotesTypeContext.Provider>
      </SheetPermissionsContext>
    </CSSReset>
  );
};
