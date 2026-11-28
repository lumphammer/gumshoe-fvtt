import { memo } from "react";

import { useSystemMethods } from "../../hooks/useSystemMethods";
import type { WeaponItem } from "../../module/items/weapon";
import { absoluteCover } from "../absoluteCover";
import { InputGrid } from "../inputs/InputGrid";
import { RichTextEditor } from "../inputs/RichTextEditor";
import { WeaponAmmoField } from "./WeaponAmmoField";
import { WeaponAttackPanel } from "./WeaponAttackPanel";
import { css } from "../../styled-system/css";

interface WeaponMainProps {
  /** Only to write through (and for the attack panel, which reads it itself) */
  item: WeaponItem;
  notes: string;
  /** for a weapon not on an actor, which shows only its ammo */
  usesAmmo: boolean;
}

export const WeaponMain = memo(function WeaponMain({
  item,
  notes,
  usesAmmo,
}: WeaponMainProps) {
  const { setNotes } = useSystemMethods(item);
  return (
    <div
      className={css({
        ...absoluteCover,
        display: "flex",
        flexDirection: "column",
      })}
    >
      {/* only a character's weapons can attack (an item keeps its parent
          for life, so this can be read live) */}
      {item.isOwned ? (
        <WeaponAttackPanel weapon={item} />
      ) : (
        // but it can still be loaded
        usesAmmo && (
          <InputGrid>
            <WeaponAmmoField weapon={item} />
          </InputGrid>
        )
      )}
      <div
        className={css({
          flex: "[1]",
          position: "relative",
          marginTop: "0.3em",
        })}
      >
        <RichTextEditor name="notes" html={notes} onSave={setNotes} />
      </div>
    </div>
  );
});
