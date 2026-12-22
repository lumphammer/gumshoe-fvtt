import { useActorSnapshot } from "../../hooks/useActorSnapshot";
import { getPersonalDetailsInSlotIn } from "../../module/actors/pcDerived";
import { useIsEditable } from "../../hooks/useIsEditable";
import type { PCActor } from "../../module/actors/pc";
import { GridField } from "../inputs/GridField";
import { DriveButton } from "./DriveButton";
import { PersonalDetailSlug } from "./PersonalDetailSlug";
import { Slug } from "./Slug";
import { css } from "../../styled-system/css";

export const PersonalDetailField = ({
  actor,
  name,
  slotIndex,
  drive = false,
}: {
  actor: PCActor;
  name: string;
  slotIndex: number;
  /** it's a Drive, which can be resisted or obeyed */
  drive?: boolean;
}) => {
  const personalDetails = useActorSnapshot(actor, (snapshot) =>
    getPersonalDetailsInSlotIn(snapshot.items, slotIndex).map((item) => ({
      id: item._id ?? "",
      name: item.name,
      img: item.img,
    })),
  );
  const isEditable = useIsEditable();

  return (
    <GridField
      noTranslate
      label={name}
      className={css({
        position: "relative",
        display: "flex",
        flexWrap: "wrap",
        flexDirection: "row",
        // alignItems: "center",
        // justifyContent: "end",
      })}
    >
      {personalDetails.map((detail) => (
        <PersonalDetailSlug key={detail.id} actor={actor} detail={detail} />
      ))}
      {drive && (
        <DriveButton
          actor={actor}
          // the Drive's name, e.g. Revenge, if they've picked one
          driveName={personalDetails[0]?.name ?? name}
        />
      )}
      {personalDetails.length === 0 && isEditable && (
        <Slug
          onClick={() => {
            void actor.system.createPersonalDetail(slotIndex); //
          }}
        >
          Create
        </Slug>
      )}
    </GridField>
  );
};

PersonalDetailField.displayName = "ShortNotesField";
