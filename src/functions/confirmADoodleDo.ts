import { DialogV2 } from "../fvtt-exports";
import { getTranslated } from "./getTranslated";
import { assertGame } from "./isGame";

interface confirmADoodleDoArgs {
  message: string;
  confirmText: string;
  cancelText: string;
  confirmIconClass: string;
  values?: Record<string, string>;
  resolveFalseOnCancel?: boolean;
  translate?: boolean;
}

const paragraph = (text: string) => {
  const p = document.createElement("p");
  p.textContent = text;
  return p.outerHTML;
};

/**
 * Pop up a foundry confirmation box. Returns a promise that resolves `true`
 * when the user clicks the confirm button.
 * The default behaviour is to not resolve at all if the user clicks `cancel`,
 * sine most commonly you want to just do nothing, but if you specify
 * `resolveFalseOnCancel: true` it will resolve `false` in that case.
 */
export const confirmADoodleDo = ({
  message,
  confirmText,
  cancelText,
  confirmIconClass,
  values = {},
  resolveFalseOnCancel = false,
  translate = true,
}: confirmADoodleDoArgs) => {
  assertGame(game);
  const tlMessage = translate ? getTranslated(message, values) : message;
  const tlConfirmText = translate
    ? getTranslated(confirmText, values)
    : confirmText;
  const tlCancelText = translate
    ? getTranslated(cancelText, values)
    : cancelText;
  const promise = new Promise<boolean>((resolve) => {
    const onConfirm = () => {
      resolve(true);
    };
    const onCancel = () => {
      if (resolveFalseOnCancel) {
        resolve(false);
      }
    };
    const d = new DialogV2({
      window: {
        title: "Confirm",
      },
      // build the paragraph through the DOM rather than interpolating: callers
      // put document names in here, and none of them wants markup
      content: paragraph(tlMessage),
      // Foundry's order: the action first, Cancel last. Cancel stays the
      // default, since these prompts guard against mistakes
      buttons: [
        {
          label: tlConfirmText,
          callback: onConfirm,
          icon: `fas ${confirmIconClass}`,
          action: "confirm",
          // Foundry's primary button
          class: "bright",
        },
        {
          label: tlCancelText,
          callback: onCancel,
          icon: "fas fa-ban",
          action: "cancel",
          default: true,
        },
      ],
    });
    // closed without choosing
    d.addEventListener("close", onCancel);
    void d.render({ force: true });
  });
  return promise;
};
