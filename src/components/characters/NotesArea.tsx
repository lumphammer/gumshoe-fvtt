import { memo, useCallback, useEffect } from "react";

import { isBlankHtml } from "../../functions/isBlankHtml";
import { useActorSnapshot } from "../../hooks/useActorSnapshot";
import { useSettings } from "../../hooks/useSettings";
import { useActorSheetContext } from "../../hooks/useSheetContexts";
import { useSystemMethods } from "../../hooks/useSystemMethods";
import { assertPCActor } from "../../module/actors/pc";
import { isNotesFieldReplaced } from "../../module/pillars/replacedNotes";
import {
  areDisordersOn,
  arePillarsOn,
  areSourcesOn,
} from "../../module/stability/settings";
import { IndexedRichTextEditor } from "../inputs/IndexedRichTextEditor";
import { NotesTypeContext } from "../NotesTypeContext";
import { Translate } from "../Translate";
import { css } from "../../styled-system/css";

type NotesAreaProps = {
  /**
   * Replaced fields (by index) which have had something in them since the
   * sheet was opened. The sheet keeps this, as the tab's gone while you look
   * at another.
   */
  usedReplacedNotes: readonly number[];
  setUsedReplacedNotes: (used: readonly number[]) => void;
};

/**
 * The PC's long notes, read through a snapshot. Fields which the Psyche tab
 * has replaced are left out if they're empty. One that's emptied stays until
 * the sheet's closed, so it doesn't vanish from under whoever's editing it.
 */
export const NotesArea = memo(function NotesArea({
  usedReplacedNotes,
  setUsedReplacedNotes,
}: NotesAreaProps) {
  const { actor } = useActorSheetContext();
  assertPCActor(actor);
  const longNotesNames = useSettings((s) => s.longNotes);
  const longNotes = useActorSnapshot(
    actor,
    (snapshot) => snapshot.system.longNotes,
  );
  const replaced = useSettings((s) =>
    s.longNotes.map((name) =>
      isNotesFieldReplaced(name, {
        pillarsOn: arePillarsOn(s),
        sourcesOn: areSourcesOn(s),
        disordersOn: areDisordersOn(s),
      }),
    ),
  );
  const newlyUsed = replaced.flatMap((isReplaced, i) =>
    isReplaced &&
    !isBlankHtml(longNotes[i] ?? "") &&
    !usedReplacedNotes.includes(i)
      ? [i]
      : [],
  );
  useEffect(() => {
    if (newlyUsed.length > 0) {
      setUsedReplacedNotes([...usedReplacedNotes, ...newlyUsed]);
    }
  });
  const { setLongNote } = useSystemMethods(actor);

  const updateLongNote = useCallback(
    (value: string, index: number) => {
      void setLongNote(index, value);
    },
    [setLongNote],
  );

  return (
    <div
      className={css({
        position: "absolute",
        inset: "0.5em",
        display: "flex",
        flexDirection: "column",
        gap: "0.5em",
      })}
    >
      {longNotesNames.map((name, i) => {
        const isReplaced = replaced[i] ?? false;
        if (
          isReplaced &&
          !usedReplacedNotes.includes(i) &&
          !newlyUsed.includes(i)
        ) {
          return null;
        }
        return (
          <NotesTypeContext.Provider key={`${name}--${i}`} value="pcNote">
            <h3>{name}</h3>
            {isReplaced && (
              <i data-testid="replaced-notes-hint">
                <Translate>ReplacedNotesHint</Translate>
              </i>
            )}
            <div
              className={css({
                flex: "[1]",
                position: "relative",
                minHeight: "10em",
              })}
            >
              <IndexedRichTextEditor
                name="longNotes"
                index={i}
                html={longNotes[i] ?? ""}
                onSave={updateLongNote}
              />
            </div>
          </NotesTypeContext.Provider>
        );
      })}
    </div>
  );
});
