// The changes a card about losing what a rating supports can ask for (see
// `detailLoss.ts`). Pure: keep Foundry out of this file.

/** one of them goes, crumbling or smashed; or a smashed one's test is made */
export type DetailLossEdit =
  | { kind: "lose"; entryId: string; smashed: boolean }
  | { kind: "testMade" };

/** Whether something from the socket is one */
export function isDetailLossEdit(x: unknown): x is DetailLossEdit {
  if (x === null || typeof x !== "object" || Array.isArray(x)) return false;
  const edit = x as Record<string, unknown>;
  if (edit["kind"] === "testMade") return Object.keys(edit).length === 1;
  return (
    edit["kind"] === "lose" &&
    Object.keys(edit).length === 3 &&
    typeof edit["entryId"] === "string" &&
    edit["entryId"].length > 0 &&
    typeof edit["smashed"] === "boolean"
  );
}
