import { memo } from "react";

import { useSystemMethods } from "../../hooks/useSystemMethods";
import type { WeaponItem } from "../../module/items/weapon";
import { absoluteCover } from "../absoluteCover";
import { RichTextEditor } from "../inputs/RichTextEditor";
import { WeaponAttackPanel } from "./WeaponAttackPanel";
import { css } from "../../styled-system/css";

interface WeaponMainProps {
  /** Only to write through (and for the attack panel, which reads it itself) */
  item: WeaponItem;
  notes: string;
}

export const WeaponMain = memo(function WeaponMain({
  item,
  notes,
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
      {item.isOwned && <WeaponAttackPanel weapon={item} />}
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
