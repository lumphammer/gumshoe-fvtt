import type { AbilityCategory } from "@lumphammer/investigator-fvtt-types";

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
  /** its category, to show its icon before the name (in one list) */
  category?: AbilityCategory;
  className?: string;
};

/**
 * An ability's name in its row on a character sheet: clicking it opens the
 * ability's sheet, and it can be dragged (e.g. to another sheet).
 */
export const AbilityNameLink = ({
  ability,
  name,
  category,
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
        category === undefined && className,
      )}
    >
      {name}
    </a>
  );
  if (category === undefined) return link;
  return (
    <span
      className={cx(
        css({ display: "flex", alignItems: "center", gap: "0.3em" }),
        className,
      )}
    >
      <AbilityCategoryIcon name={category.name} iconPath={category.iconPath} />
      {link}
    </span>
  );
};
