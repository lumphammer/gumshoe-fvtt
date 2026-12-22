import type { DragEvent, KeyboardEvent, ReactNode } from "react";
import { useEffect, useId, useRef, useState } from "react";

import { getTranslated } from "../../functions/getTranslated";
import { openSheet } from "../../functions/openSheet";
import { systemLogger } from "../../functions/utilities";
import { useItemSelector } from "../../hooks/useItemSnapshot";
import { useIsEditable } from "../../hooks/useIsEditable";
import { useSnapshotSelector } from "../../hooks/useSnapshot";
import type { GeneralAbilityItem } from "../../module/items/generalAbility";
import type { SupportEntry } from "../../module/pillars/rules";
import {
  getDetailPlaces,
  getStandingEntries,
  getSupportedCount,
  moveEntry,
} from "../../module/pillars/rules";
import { getWorldActorsStore } from "../../module/snapshots/documentStores";
import { css } from "../../styled-system/css";
import { IdContext, labelIdFor } from "../IdContext";
import { AsyncTextArea } from "../inputs/AsyncTextArea";
import { AsyncTextInput } from "../inputs/AsyncTextInput";
import { Button } from "../inputs/Button";
import { parseFoundryDragData } from "../inputs/parseFoundryDragData";
import { TextInput } from "../inputs/TextInput";
import { RollPopover } from "../characters/RollPopover";
import { Translate } from "../Translate";

/** the one being dragged, so a drop knows it's from this list */
const dragType = "application/x-investigator-support-entry";

/** The live list, so a change made from a stale render keeps the others' */
function liveEntries(ability: GeneralAbilityItem): SupportEntry[] {
  return ability.system.supports.entries.map((entry) => ({ ...entry }));
}

/** As shown: the standing ones, then the lost */
function inShownOrder<T extends { lost: boolean }>(entries: readonly T[]): T[] {
  return [
    ...getStandingEntries(entries),
    ...entries.filter(({ lost }) => lost),
  ];
}

/** Whether the rating has room for another standing one, live */
function hasRoom(ability: GeneralAbilityItem): boolean {
  return (
    getStandingEntries(ability.system.supports.entries).length <
    getSupportedCount(ability.system.rating)
  );
}

function save(ability: GeneralAbilityItem, entries: readonly SupportEntry[]) {
  return ability.system.setSupportEntries(entries).catch((error: unknown) => {
    systemLogger.error("Failed to change what the rating supports", error);
  });
}

function changeEntry(
  ability: GeneralAbilityItem,
  id: string,
  change: Partial<Omit<SupportEntry, "id">>,
) {
  return save(
    ability,
    liveEntries(ability).map((entry) =>
      entry.id === id ? { ...entry, ...change } : entry,
    ),
  );
}

/** A labelled field in an editor */
const Field = ({ label, children }: { label: string; children: ReactNode }) => {
  const id = useId();
  return (
    <IdContext.Provider value={id}>
      <div
        className={css({
          display: "flex",
          flexDirection: "column",
          gap: "0.15em",
        })}
      >
        <label
          id={labelIdFor(id)}
          htmlFor={id}
          className={css({ fontSize: "0.85em", opacity: "0.8" })}
        >
          <Translate>{label}</Translate>
        </label>
        {children}
      </div>
    </IdContext.Provider>
  );
};

/** Someone it's about: dropped on from the sidebar, opened, unlinked */
const LinkedActor = ({
  ability,
  entry,
}: {
  ability: GeneralAbilityItem;
  entry: SupportEntry;
}) => {
  const isEditable = useIsEditable();
  const name = useSnapshotSelector(
    getWorldActorsStore(),
    (actors) =>
      actors.find((actor) => actor.uuid === entry.actorUuid)?.name ?? null,
  );
  const [over, setOver] = useState(false);
  const onDrop = (event: DragEvent) => {
    setOver(false);
    const data = parseFoundryDragData(event.dataTransfer.getData("text/plain"));
    if (data?.type !== "Actor" || typeof data.uuid !== "string") return;
    event.preventDefault();
    event.stopPropagation();
    void changeEntry(ability, entry.id, { actorUuid: data.uuid });
  };
  return (
    <div
      data-testid="support-actor"
      onDragOver={(event) => {
        if (!isEditable) return;
        event.preventDefault();
        setOver(true);
      }}
      onDragLeave={() => setOver(false)}
      onDrop={isEditable ? onDrop : undefined}
      className={css({
        display: "flex",
        alignItems: "center",
        gap: "0.5em",
        minHeight: "2em",
        padding: "0.2em 0.4em",
        border: "1px dashed currentColor",
        borderRadius: "[0.2em]",
        "&[data-over]": { borderStyle: "solid" },
      })}
      data-over={over || undefined}
    >
      {entry.actorUuid === "" ? (
        <span className={css({ fontStyle: "italic", opacity: "0.7" })}>
          <Translate>DropAnActorHere</Translate>
        </span>
      ) : (
        <>
          <button
            type="button"
            className={css({ flex: "1", textAlign: "start" })}
            onClick={() => openSheet(fromUuidSync(entry.actorUuid) as never)}
          >
            {name ?? getTranslated("ActorNotFound")}
          </button>
          {isEditable && (
            <button
              type="button"
              aria-label={getTranslated("Unlink")}
              title={getTranslated("Unlink")}
              onClick={() => {
                void changeEntry(ability, entry.id, { actorUuid: "" });
              }}
            >
              ✕
            </button>
          )}
        </>
      )}
    </div>
  );
};

/** One's own editor, in its popover */
const EntryEditor = ({
  ability,
  entry,
  close,
}: {
  ability: GeneralAbilityItem;
  entry: SupportEntry;
  close: () => void;
}) => {
  const isEditable = useIsEditable();
  // back from lost only if the rating has room for it
  const canRestore = useItemSelector(
    ability,
    (snapshot) =>
      getStandingEntries(snapshot.system.supports.entries).length <
      getSupportedCount(snapshot.system.rating),
  );
  const noRoom = entry.lost && !canRestore;
  return (
    <div
      className={css({
        display: "flex",
        flexDirection: "column",
        gap: "0.5em",
      })}
    >
      <Field label="Name">
        <AsyncTextInput
          value={entry.name}
          required
          onChange={(name) => changeEntry(ability, entry.id, { name })}
        />
      </Field>
      <Field label="Notes">
        <AsyncTextArea
          value={entry.notes}
          onChange={(notes) => changeEntry(ability, entry.id, { notes })}
          className={css({ minHeight: "5em" })}
        />
      </Field>
      <Field label="Who it's about">
        <LinkedActor ability={ability} entry={entry} />
      </Field>
      {isEditable && (
        // it moves to the other end of the list, so this closes
        <Button
          disabled={noRoom}
          title={noRoom ? getTranslated("NoRoomForIt") : undefined}
          onClick={() => {
            if (entry.lost && !hasRoom(ability)) return;
            close();
            void changeEntry(ability, entry.id, { lost: !entry.lost });
          }}
        >
          <Translate>{entry.lost ? "NotLost" : "MarkLost"}</Translate>
        </Button>
      )}
      {isEditable && (
        <Button
          onClick={() => {
            close();
            void save(
              ability,
              liveEntries(ability).filter((other) => other.id !== entry.id),
            );
          }}
        >
          <Translate>Delete</Translate>
        </Button>
      )}
    </div>
  );
};

/** Naming a new one */
const AddEntry = ({
  ability,
  close,
}: {
  ability: GeneralAbilityItem;
  close: () => void;
}) => {
  const [name, setName] = useState("");
  const add = () => {
    const trimmed = name.trim();
    if (trimmed === "") return;
    close();
    // filled up meanwhile
    if (!hasRoom(ability)) return;
    void save(ability, [
      ...liveEntries(ability),
      {
        id: foundry.utils.randomID(),
        name: trimmed,
        lost: false,
        notes: "",
        actorUuid: "",
      },
    ]);
  };
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        add();
      }}
      className={css({
        display: "flex",
        flexDirection: "column",
        gap: "0.5em",
      })}
    >
      <Field label="Name">
        <TextInput value={name} onChange={setName} />
      </Field>
      <Button onClick={add} disabled={name.trim() === ""}>
        <Translate>Add</Translate>
      </Button>
    </form>
  );
};

const placeClass = css({
  fontSize: "0.8em",
  opacity: "0.7",
  textAlign: "end",
  paddingTop: "0.15em",
});

const rowClass = css({
  display: "grid",
  gridTemplateColumns: "1.6em 1fr",
  gap: "0.2em",
  marginBottom: "0.15em",
});

const nameClass = css({
  textAlign: "start",
  overflowWrap: "anywhere",
  "&[data-lost]": { textDecoration: "line-through", opacity: "0.55" },
});

type SupportsListProps = {
  ability: GeneralAbilityItem;
  className?: string;
};

/**
 * What an ability's rating supports, e.g. Pillars of Sanity under Sanity: the
 * standing ones first, each with the rating it needs, then the lost ones,
 * crossed out. Dragging (or Alt and the arrow keys) puts them in order, which
 * says which needs which. Nothing if the ability doesn't support any.
 */
export const SupportsList = ({ ability, className }: SupportsListProps) => {
  const { label, entries, rating, loseOnRatingDrop } = useItemSelector(
    ability,
    (snapshot) => ({
      label: snapshot.system.supports.label,
      loseOnRatingDrop: snapshot.system.supports.loseOnRatingDrop,
      entries: snapshot.system.supports.entries,
      rating: snapshot.system.rating,
    }),
  );
  const isEditable = useIsEditable();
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
      ?.querySelector<HTMLElement>(`[data-entry-id="${CSS.escape(id)}"] button`)
      ?.focus();
  }, [entries]);

  if (label === "") return null;

  const standing = getStandingEntries(entries);
  const shown = inShownOrder(entries);
  const places = getDetailPlaces(rating, standing.length);
  // the one on the highest place, when a drop below it costs one: the player
  // still picks which goes, but this is the one the order says
  const nextToGo = loseOnRatingDrop
    ? standing[Math.min(standing.length, places.length) - 1]?.id
    : undefined;

  // from the live list, so it keeps a change made since this render
  const move = (id: string, to: number) => {
    void save(ability, moveEntry(inShownOrder(liveEntries(ability)), id, to));
  };

  const onKeyDown = (event: KeyboardEvent, id: string, index: number) => {
    if (!event.altKey || !isEditable) return;
    const step = { ArrowUp: -1, ArrowDown: 1 }[event.key];
    if (step === undefined) return;
    event.preventDefault();
    const to = index + step;
    // already at the end: nothing would change, or put focus back
    if (to < 0 || to >= shown.length) return;
    refocus.current = id;
    move(id, to);
  };

  const onDrop = (event: DragEvent, index: number) => {
    const id = event.dataTransfer.getData(dragType);
    if (id === "" || !shown.some((entry) => entry.id === id)) return;
    event.preventDefault();
    event.stopPropagation();
    setDragging(null);
    move(id, index);
  };

  return (
    <div className={className}>
      <div
        className={css({
          fontVariant: "small-caps",
          fontSize: "0.85em",
          opacity: "0.8",
        })}
      >
        {label}
      </div>
      <ol
        ref={listRef}
        aria-label={label}
        data-testid="supports-list"
        className={css({
          listStyle: "none",
          margin: "0",
          padding: "0",
          fontSize: "0.85em",
          lineHeight: "1.25",
        })}
      >
        {shown.map((entry, index) => {
          const place = entry.lost ? undefined : places[index];
          const isNext = entry.id === nextToGo;
          const name = entry.name || getTranslated("Unnamed");
          const ariaLabel =
            (entry.lost
              ? getTranslated("NameLost", { Name: name })
              : place
                ? getTranslated("NameNeedsRating", {
                    Name: name,
                    Rating: String(place.value),
                  })
                : name) + (isNext ? `, ${getTranslated("NextToGo")}` : "");
          return (
            <li
              key={entry.id}
              data-entry-id={entry.id}
              data-testid="support-entry"
              draggable={isEditable}
              onDragStart={(event) => {
                event.dataTransfer.setData(dragType, entry.id);
                setDragging(entry.id);
              }}
              onDragEnd={() => setDragging(null)}
              onDragOver={(event) => {
                if (event.dataTransfer.types.includes(dragType)) {
                  event.preventDefault();
                }
              }}
              onDrop={(event) => onDrop(event, index)}
              className={rowClass}
              style={{
                cursor: isEditable ? "grab" : undefined,
                opacity: dragging === entry.id ? 0.4 : undefined,
              }}
            >
              <span aria-hidden className={placeClass}>
                {place?.value}
              </span>
              <div>
                <RollPopover
                  label={name}
                  trigger={
                    <span data-testid="support-name">
                      {name}
                      {entry.notes !== "" && (
                        <span aria-hidden className={css({ opacity: "0.6" })}>
                          {" "}
                          ✎
                        </span>
                      )}
                    </span>
                  }
                  triggerProps={{
                    "aria-label": ariaLabel,
                    title: entry.notes || getTranslated("SupportEntryHint"),
                    className: nameClass,
                    ...{ "data-lost": entry.lost || undefined },
                    onKeyDown: (event) => onKeyDown(event, entry.id, index),
                  }}
                >
                  {(close) => (
                    <EntryEditor
                      ability={ability}
                      entry={entry}
                      close={close}
                    />
                  )}
                </RollPopover>
                {isNext && (
                  <span
                    data-testid="next-to-go"
                    aria-hidden
                    className={css({
                      marginInlineStart: "0.4em",
                      fontSize: "0.85em",
                      fontStyle: "italic",
                      opacity: "0.7",
                    })}
                  >
                    <Translate>NextToGo</Translate>
                  </span>
                )}
              </div>
            </li>
          );
        })}
        {isEditable && standing.length < places.length && (
          <li className={rowClass}>
            <span aria-hidden className={placeClass}>
              {places[standing.length]?.value}
            </span>
            <div>
              <RollPopover
                label={getTranslated("AddLabel", { Label: label })}
                trigger={
                  <>
                    + <Translate>Add</Translate>
                  </>
                }
                triggerProps={{
                  "aria-label": getTranslated("AddLabel", { Label: label }),
                  className: css({ fontStyle: "italic", opacity: "0.8" }),
                }}
              >
                {(close) => <AddEntry ability={ability} close={close} />}
              </RollPopover>
            </div>
          </li>
        )}
      </ol>
    </div>
  );
};
