import { openSheet } from "../../functions/openSheet";
import { css } from "../../styled-system/css";
import { Slug } from "./Slug";

interface PersonalDetailSlugProps {
  actor: Actor;
  /** the personal detail item (e.g. from a snapshot) */
  detail: { id: string; name: string; img: string | null; lost?: boolean };
}

export const PersonalDetailSlug = ({
  actor,
  detail,
}: PersonalDetailSlugProps) => {
  return (
    <Slug
      item={detail}
      // gone (e.g. a Pillar of Sanity which crumbled), but still remembered
      className={
        detail.lost
          ? css({ textDecoration: "line-through", opacity: "0.6" })
          : undefined
      }
      onClick={() => {
        // the live item, only when it's clicked
        openSheet(actor.items.get(detail.id));
      }}
    >
      {detail.name}
    </Slug>
  );
};

PersonalDetailSlug.displayName = "PersonalDetailSlug";
