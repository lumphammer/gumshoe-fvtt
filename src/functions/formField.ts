import { systemId } from "../constants";
import { getTranslated } from "./getTranslated";

/**
 * A row of a Foundry form (a prompt's, built through the DOM): a label, the
 * input it's for, and maybe a hint
 */
export function formField(
  label: string,
  input: HTMLElement,
  hint?: string,
): HTMLElement {
  const group = document.createElement("div");
  group.className = "form-group";
  const labelElement = document.createElement("label");
  labelElement.textContent = getTranslated(label);
  input.id = `${systemId}-form-${input.getAttribute("name")}`;
  labelElement.htmlFor = input.id;
  const fields = document.createElement("div");
  fields.className = "form-fields";
  fields.append(input);
  group.append(labelElement, fields);
  if (hint !== undefined) {
    const hintElement = document.createElement("p");
    hintElement.className = "hint";
    hintElement.textContent = getTranslated(hint);
    group.append(hintElement);
  }
  return group;
}

/**
 * A `<select>` for a form that's built through the DOM and then serialised (so
 * what's picked is an attribute, not a property)
 */
export function formSelect(
  name: string,
  options: readonly { value: string; label: string }[],
  picked?: string,
): HTMLSelectElement {
  const select = document.createElement("select");
  select.name = name;
  for (const { value, label } of options) {
    const option = document.createElement("option");
    option.value = value;
    option.textContent = label;
    option.defaultSelected = value === picked;
    select.append(option);
  }
  return select;
}
