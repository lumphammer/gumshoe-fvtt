import type { ComponentProps } from "react";

import { confirmAndDeleteItem } from "../../functions/confirmAndDeleteItem";
import { getTranslated } from "../../functions/getTranslated";
import type { InvestigatorItem } from "../../module/items/InvestigatorItem";
import { ItemRowButton } from "./ItemRowButton";

type DeleteItemButtonProps = Omit<
  ComponentProps<typeof ItemRowButton>,
  "onClick" | "label" | "icon"
> & {
  item: InvestigatorItem;
};

/**
 * A small trash-can button for a row in a list of items, which deletes the
 * item after confirming
 */
export const DeleteItemButton = ({ item, ...rest }: DeleteItemButtonProps) => (
  <ItemRowButton
    label={getTranslated("Delete")}
    icon="fa-trash"
    {...rest}
    onClick={() => void confirmAndDeleteItem(item)}
  />
);

DeleteItemButton.displayName = "DeleteItemButton";
