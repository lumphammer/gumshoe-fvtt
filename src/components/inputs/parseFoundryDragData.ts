import type { JSONValue } from "fvtt-types/utils";

type FoundryDragData = {
  type: string;
  /** not checked: legacy payloads don't have one */
  uuid?: JSONValue;
  [key: string]: JSONValue;
};

export function parseFoundryDragData(text: string): FoundryDragData | null {
  try {
    const data: unknown = JSON.parse(text);
    if (
      data === null ||
      Array.isArray(data) ||
      typeof data !== "object" ||
      !("type" in data) ||
      typeof data.type !== "string" ||
      data.type.length === 0
    ) {
      return null;
    }
    return data as FoundryDragData;
  } catch {
    return null;
  }
}
