import { useActorSnapshot } from "../../hooks/useActorSnapshot";
import { getPersonalDetailsInSlotIn } from "../../module/actors/pcDerived";
import { findGeneralAbilityIn } from "../../module/items/findGeneralAbility";
import { getSupportedCount } from "../../module/pillars/rules";
import { getTranslated } from "../../functions/getTranslated";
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
  countedBy = "",
}: {
  actor: PCActor;
  name: string;
  slotIndex: number;
  /** it's a Drive, which can be resisted or obeyed */
  drive?: boolean;
  /** the ability whose rating supports them, one for each 3 points */
  countedBy?: string;
}) => {
  const { personalDetails, supported, onTracker } = useActorSnapshot(
    actor,
    (snapshot) => ({
      personalDetails: getPersonalDetailsInSlotIn(
        snapshot.items,
        slotIndex,
      ).map((item) => ({
        id: item._id ?? "",
        name: item.name,
        img: item.img,
        lost: item.system.lost ?? false,
      })),
      // listed under the ability's tracker instead (`CountedDetailsList`)
      onTracker:
        countedBy !== "" &&
        Boolean(
          findGeneralAbilityIn(snapshot.items, countedBy)?.system.showTracker,
        ),
      // how many the rating supports, if it's that sort of detail
      supported:
        countedBy === ""
          ? null
          : getSupportedCount(
              findGeneralAbilityIn(snapshot.items, countedBy)?.system.rating ??
                0,
            ),
    }),
  );
  const standing = personalDetails.filter(({ lost }) => !lost).length;
  // room for another: there's none yet, or the rating supports more
  const canCreate =
    supported === null ? personalDetails.length === 0 : standing < supported;
  const isEditable = useIsEditable();
  if (onTracker) return null;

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
      {supported !== null && (
        <span
          data-testid="detail-count"
          title={getTranslated("DetailCountHint", {
            AbilityName: countedBy,
          })}
          className={css({
            alignSelf: "center",
            marginInline: "0.3em",
            opacity: "0.8",
          })}
        >
          {standing}/{supported}
        </span>
      )}
      {canCreate && isEditable && (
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
