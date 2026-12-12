import { useEffect, useRef, useState } from "react";

import { popOutClickedImage } from "../../functions/popOutClickedImage";
import { cleanAndEnrichHtml } from "../../functions/textFunctions";
import { systemLogger } from "../../functions/utilities";
import { useIsEditable } from "../../hooks/useIsEditable";
import { useDocumentSheetContext } from "../../hooks/useSheetContexts";
import { NotesDisplay } from "./NotesDisplay";
import { css, cx } from "../../styled-system/css";
import { prose, richText } from "../../styled-system/recipes";
import { getTranslated } from "../../functions/getTranslated";

type RichTextEditorProps = {
  /** optional class */
  className?: string;
  /** html string */
  html: string;
  /** callback for saving */
  onSave: (html: string) => void;
  /**
   * identifier for collaborative editing. used for matchmaking when multiple
   * people are in edit mode. It doesn't technically matter what the name is, as
   * long as everyone editing the same content is using the same name. the best
   * idea is to use the field name, i.e. "notes".
   */
  name: string;
};

/** React wrapper around fvtt's HTMLProseMirrorElement */
const EditableRichTextEditor = ({
  className = "",
  html,
  onSave,
  name,
}: RichTextEditorProps) => {
  const { doc } = useDocumentSheetContext();

  const divRef = useRef<HTMLDivElement>(null);

  // enriching HTML is async for some reason, so we need to treat it like a data
  // fetch and set a piece of state for it. We also stash it in a ref so editor
  // instances can read it even if they have closed over a stale value of
  // `enriched`.
  const [enriched, setEnriched] = useState("");
  const enrichedRef = useRef(enriched);
  useEffect(() => {
    void cleanAndEnrichHtml(html).then((enriched) => {
      setEnriched(enriched);
      enrichedRef.current = enriched;
    });
  }, [html]);

  // this effect creates the actual HTMLProseMirrorElement instance and shoves
  // it into the DOM.
  useEffect(() => {
    // drop out if there's already an open editor here -  see [1]
    const child = divRef.current?.getElementsByTagName("prose-mirror").item(0);
    if (
      child instanceof foundry.applications.elements.HTMLProseMirrorElement &&
      child.open
    ) {
      systemLogger.log("editor still present, not creating a new one");
      return;
    } else {
      child?.remove();
    }
    // borrowed lovingly from
    // https://github.com/asacolips-projects/13th-age/blob/acd49c1d8b1eaf63f544c1d2e5a4aa1a74742c9e/src/module/item/power-sheet-v2.js#L148
    const editor = foundry.applications.elements.HTMLProseMirrorElement.create({
      toggled: true,
      collaborate: true,
      documentUUID: doc.uuid ?? undefined,
      enriched,
      name,
      value: html,
    });
    // the text in it, in both modes: on its own element inside the frame
    // (`richText`), so a theme's styles for each can't collide
    editor.classList.add(prose());
    // set up the save callback
    editor.addEventListener("save", () => {
      // do the actual save
      onSave(editor.value);
      // [2] HTMLProseMirrorElement has no way to update the HTML once it's
      // mounted, so we need to queue up a task to update it by hand from the
      // ref now.
      setTimeout(() => {
        const contentElement = editor
          .getElementsByClassName("editor-content")
          .item(0);
        if (contentElement) {
          systemLogger.log("updating editor content", enrichedRef.current);
          contentElement.innerHTML = enrichedRef.current;
        }
      }, 0);
    });
    // attach to DOM
    divRef.current?.appendChild(editor);
    // Foundry's edit button is only an icon: name it (it's made when the
    // editor is attached)
    const toggle = editor.querySelector("button.toggle");
    toggle?.setAttribute("aria-label", getTranslated("Edit"));
    toggle?.querySelector("i")?.setAttribute("aria-hidden", "true");

    const div = divRef.current;
    // teardown function
    return () => {
      // [1] if the editor is open, we do not remove it just because the HTML
      // has updated. This is because 1. It's super annoying to have your
      // editing session ended because some *else* saved, and 2. while we're in
      // edit mode, collaborative editing will keep the display up to date.
      // However, see [2].
      if (editor.open) {
        systemLogger.log("editor open, not removing");
      } else {
        systemLogger.log("removing editor");
        editor.remove();
        if (div) {
          div.innerHTML = "";
        }
      }
    };
  }, [doc.uuid, enriched, html, name, onSave]);

  return (
    <div
      ref={divRef}
      onClick={popOutClickedImage}
      className={cx(
        cx(richText(), className),
        css({
          position: "absolute",
          inset: "0px",
          "& prose-mirror:not([open]) img:not(.nopopout)": {
            cursor: "pointer",
          },
          // Foundry shows the edit button only on hover, with `display`, so
          // it can't be reached from the keyboard: it's hidden with opacity
          // instead, and shown on focus too
          "& prose-mirror button.toggle:enabled": {
            display: "block",
            opacity: 0,
          },
          "& prose-mirror:hover button.toggle:enabled": { opacity: 1 },
          "& prose-mirror button.toggle:enabled:focus-visible": { opacity: 1 },
          "& .prosemirror": {
            position: "absolute",
            inset: "0.5em",
            "& button.icon.toggle": {
              position: "absolute",
              top: "0px",
              right: "0px",
              width: "2em",
              height: "2em",
            },
            "& .menu-container": {
              flexBasis: "min-content",
              "& menu": {
                position: "static",
                backgroundColor: "transparent",
                padding: 0,
              },
            },
          },
        }),
      )}
    ></div>
  );
};

/** A rich text editor. Where the user can't edit, it just shows the HTML. */
export const RichTextEditor = (props: RichTextEditorProps) => {
  const isEditable = useIsEditable();
  return isEditable ? (
    <EditableRichTextEditor {...props} />
  ) : (
    <NotesDisplay className={props.className} html={props.html} />
  );
};
