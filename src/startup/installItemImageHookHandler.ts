import {
  bondIcon,
  dedicatedPoolIcon,
  disorderIcon,
  networkContactIcon,
  cardIcon,
  equipmentIcon,
  generalAbilityIcon,
  investigativeAbilityIcon,
  personalDetailIcon,
  pillarOfSanityIcon,
  sourceOfStabilityIcon,
  weaponIcon,
} from "../constants";
import { assertGame } from "../functions/isGame";
import { isNullOrEmptyString } from "../functions/utilities";
import { isBondItem } from "../module/items/bond";
import { isNetworkContactItem } from "../module/items/networkContact";
import { isCardItem } from "../module/items/card";
import { isDedicatedPoolItem } from "../module/items/dedicatedPool";
import { isEquipmentItem } from "../module/items/equipment";
import { isGeneralAbilityItem } from "../module/items/generalAbility";
import { isPersonalDetailItem } from "../module/items/personalDetail";
import { isPillarOfSanityItem } from "../module/items/pillarOfSanity";
import { isSourceOfStabilityItem } from "../module/items/sourceOfStability";
import { isDisorderItem } from "../module/items/disorder";
import { isWeaponItem } from "../module/items/weapon";

export const installItemImageHookHandler = () => {
  Hooks.on(
    "preCreateItem",
    (item: Item, createData: Item.CreateData, options: any, userId: string) => {
      assertGame(game);
      if (game.userId !== userId) return;

      // set image
      if (
        isNullOrEmptyString(item.img) ||
        item.img === "icons/svg/item-bag.svg"
      ) {
        item.updateSource({
          img: isWeaponItem(item)
            ? weaponIcon
            : isEquipmentItem(item)
              ? equipmentIcon
              : isGeneralAbilityItem(item)
                ? generalAbilityIcon
                : isPersonalDetailItem(item)
                  ? personalDetailIcon
                  : isCardItem(item)
                    ? cardIcon
                    : isBondItem(item)
                      ? bondIcon
                      : isNetworkContactItem(item)
                        ? networkContactIcon
                        : isDedicatedPoolItem(item)
                          ? dedicatedPoolIcon
                          : isPillarOfSanityItem(item)
                            ? pillarOfSanityIcon
                            : isSourceOfStabilityItem(item)
                              ? sourceOfStabilityIcon
                              : isDisorderItem(item)
                                ? disorderIcon
                                : investigativeAbilityIcon,
        });
      }
    },
  );
};
