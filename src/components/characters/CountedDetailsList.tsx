import type { DragEvent, KeyboardEvent } from "react";
import { useEffect, useRef, useState } from "react";

import { getTranslated } from "../../functions/getTranslated";
import { openSheet } from "../../functions/openSheet";
import { systemLogger } from "../../functions/utilities";
import { useActorSnapshot } from "../../hooks/useActorSnapshot";
import { useDragStart } from "../../hooks/useDragStart";
import { useIsEditable } from "../../hooks/useIsEditable";
import { useSettings } from "../../hooks/useSettings";
import type { PCActor } from "../../module/actors/pc";
import { getPersonalDetailsInSlotIn } from "../../module/actors/pcDerived";
import { getDetailPlaces } from "../../module/pillars/rules";
import { css } from "../../styled-system/css";
import { buttonKeys, clickable } from "../clickable";
import { Translate } from "../Translate";

type DetailListProps = {
  actor: PCActor;
  name: string;
  slotIndex: number;
  rating: number;
};

/** the one being dragged, so a drop knows it's from this list */
const dragType = "application/x-investigator-counted-detail";

/** Put them in this order (Foundry's `sort`) */
async function reorder(actor: PCActor, ids: readonly string[]) {
  await actor.updateEmbeddedDocuments(
    "Item",
    ids.map((id, i) => ({ _id: id, sort: (i + 1) * 100_000 })),
  );
}

/**
 * One kind's list under its tracker: the standing ones first, each with the
 * rating it needs, then the lost ones, crossed out. Dragging (or Alt and the
 * arrow keys) puts them in order, which says which needs which.
 */
const DetailList = ({ actor, name, slotIndex, rating }: DetailListProps) => {
  const items = useActorSnapshot(actor, (snapshot) =>
    getPersonalDetailsInSlotIn(snapshot.items, slotIndex).map((item) => ({
      id: item._id ?? "",
      name: item.name,
      lost: item.system.lost ?? false,
    })),
  );
  const isEditable = useIsEditable();
  const onDragStart = useDragStart();
  const [dragging, setDragging] = useState<string | null>(null);
  const listRef = useRef<HTMLOListElement>(null);
  // moving one with the keys takes it out of the page and back, which loses
  // its focus: put it back
  const refocus = useRef<string | null>(null);
  useEffect(() => {
    const id = refocus.current;
    if (id === null) return;
    refocus.current = null;
    listRef.current
      ?.querySelector<HTMLElement>(`[data-item-id="${CSS.escape(id)}"] a`)
      ?.focus();
  }, [items]);
  const standing = items.filter(({ lost }) => !lost);
  const lost = items.filter(({ lost }) => lost);
  const shown = [...standing, ...lost];
  const places = getDetailPlaces(rating, standing.length);

  const move = (id: string, to: number) => {
    const ids = shown.map((item) => item.id).filter((other) => other !== id);
    ids.splice(Math.max(0, Math.min(to, ids.length)), 0, id);
    reorder(actor, ids).catch((error: unknown) => {
      systemLogger.error("Failed to reorder", error);
    });
  };

  const onKeyDown = (event: KeyboardEvent, id: string, index: number) => {
    if (!event.altKey || !isEditable) return;
    const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
    if (step === undefined) return;
    event.preventDefault();
    refocus.current = id;
    move(id, index + step);
  };

  const onDrop = (event: DragEvent, index: number) => {
    const id = event.dataTransfer.getData(dragType);
    if (id === "" || !shown.some((item) => item.id === id)) return;
    // ours: not for the sheet to make a copy of
    event.preventDefault();
    event.stopPropagation();
    setDragging(null);
    move(id, index);
  };

  return (
    <div className={css({ gridColumn: "start / end", marginBlock: "0.4em" })}>
      <div
        className={css({
          fontVariant: "small-caps",
          fontSize: "0.85em",
          opacity: "0.8",
        })}
      >
        {name}
      </div>
      <ol
        ref={listRef}
        aria-label={name}
        data-testid="counted-details"
        className={css({
          listStyle: "none",
          margin: "0",
          padding: "0",
          fontSize: "0.85em",
          lineHeight: "1.25",
        })}
      >
        {shown.map((item, index) => {
          const place = item.lost ? undefined : places[index];
          const open = () => openSheet(actor.items.get(item.id));
          const keys = buttonKeys(open);
          return (
            <li
              key={item.id}
              data-item-id={item.id}
              data-testid="counted-detail"
              draggable={isEditable}
              onDragStart={(event) => {
                // to other sheets, too
                onDragStart(event);
                event.dataTransfer.setData(dragType, item.id);
                setDragging(item.id);
              }}
              onDragEnd={() => setDragging(null)}
              onDragOver={(event) => {
                if (event.dataTransfer.types.includes(dragType)) {
                  event.preventDefault();
                }
              }}
              onDrop={(event) => onDrop(event, index)}
              className={css({
                display: "grid",
                gridTemplateColumns: "1.6em 1fr",
                gap: "0.2em",
                marginBottom: "0.15em",
                cursor: isEditable ? "grab" : undefined,
                "&[data-dragging]": { opacity: "0.4" },
              })}
              data-dragging={dragging === item.id || undefined}
            >
              <span
                aria-hidden
                className={css({
                  fontSize: "0.8em",
                  opacity: "0.7",
                  textAlign: "end",
                  paddingTop: "0.15em",
                })}
              >
                {place?.value}
              </span>
              <a
                {...keys}
                onClick={open}
                onKeyDown={(event) => {
                  onKeyDown(event, item.id, index);
                  // Enter and Space still open it
                  if (!event.defaultPrevented) keys.onKeyDown(event);
                }}
                title={
                  isEditable ? getTranslated("CountedDetailHint") : undefined
                }
                aria-label={
                  item.lost
                    ? getTranslated("NameLost", { Name: item.name })
                    : place
                      ? getTranslated("NameNeedsRating", {
                          Name: item.name,
                          Rating: String(place.value),
                        })
                      : item.name
                }
                className={css({
                  overflowWrap: "anywhere",
                  "&[data-lost]": {
                    textDecoration: "line-through",
                    opacity: "0.55",
                  },
                })}
                data-lost={item.lost || undefined}
              >
                {item.name}
              </a>
            </li>
          );
        })}
        {isEditable && standing.length < places.length && (
          <li
            className={css({
              display: "grid",
              gridTemplateColumns: "1.6em 1fr",
              gap: "0.2em",
            })}
          >
            <span
              aria-hidden
              className={css({
                fontSize: "0.8em",
                opacity: "0.7",
                textAlign: "end",
                paddingTop: "0.15em",
              })}
            >
              {places[standing.length]?.value}
            </span>
            <a
              {...clickable(() => {
                void actor.system.createPersonalDetail(slotIndex);
              })}
              className={css({ fontStyle: "italic", opacity: "0.8" })}
            >
              + <Translate>Add</Translate>
            </a>
          </li>
        )}
      </ol>
    </div>
  );
};

type CountedDetailsListProps = {
  actor: PCActor;
  /** the tracker's ability */
  abilityName: string;
  rating: number;
};

/**
 * Under a tracker: the personal details its ability's rating supports, e.g.
 * Pillars of Sanity under Sanity (see `countedBy` in the personal details
 * settings)
 */
export const CountedDetailsList = ({
  actor,
  abilityName,
  rating,
}: CountedDetailsListProps) => {
  const details = useSettings((s) =>
    s.personalDetails.flatMap((detail, slotIndex) =>
      detail.type === "item" &&
      abilityName !== "" &&
      detail.countedBy === abilityName
        ? [{ name: detail.name, slotIndex }]
        : [],
    ),
  );
  return (
    <>
      {details.map(({ name, slotIndex }) => (
        <DetailList
          key={slotIndex}
          actor={actor}
          name={name}
          slotIndex={slotIndex}
          rating={rating}
        />
      ))}
    </>
  );
};

CountedDetailsList.displayName = "CountedDetailsList";
