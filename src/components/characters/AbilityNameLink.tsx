import { openSheet } from "../../functions/openSheet";
import { useDragStart } from "../../hooks/useDragStart";
import type { AbilityItem } from "../../module/items/exports";
import { css, cx } from "../../styled-system/css";
import { AbilityCategoryIcon } from "../abilities/AbilityCategoryIcon";
import { clickable } from "../clickable";

type AbilityNameLinkProps = {
  /** the live ability, to open and drag */
  ability: AbilityItem;
  name: string;
  /**
   * its category's name, to show the category's icon (or the space for one)
   * before the name, in one list
   */
  categoryName?: string;
  categoryIconPath?: string;
  className?: string;
};

/**
 * An ability's name in its row on a character sheet: clicking it opens the
 * ability's sheet, and it can be dragged (e.g. to another sheet).
 */
export const AbilityNameLink = ({
  ability,
  name,
  categoryName,
  categoryIconPath,
  className,
}: AbilityNameLinkProps) => {
  const onDragStart = useDragStart();
  const link = (
    <a
      {...clickable(() => openSheet(ability))}
      data-item-id={ability.id}
      onDragStart={onDragStart}
      draggable="true"
      className={cx(
        "inv-default-ability-name-link",
        // beside an icon, it's a flex item: let a long name wrap, not spill
        categoryName === undefined ? className : css({ minWidth: "0" }),
      )}
    >
      {name}
    </a>
  );
  if (categoryName === undefined) return link;
  return (
    <span
      className={cx(
        css({
          // where the link would go (componentDefaults.css), so the row's
          // other cells stay beside it
          gridColumn: "ability",
          display: "flex",
          alignItems: "center",
          gap: "0.3em",
        }),
        className,
      )}
    >
      <AbilityCategoryIcon name={categoryName} iconPath={categoryIconPath} />
      {link}
    </span>
  );
};
