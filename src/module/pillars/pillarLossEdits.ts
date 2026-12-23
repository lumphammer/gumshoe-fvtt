// The changes a card about losing Pillars of Sanity can ask for (see
// `pillarLoss.ts`). Pure: keep Foundry out of this file.

/** one of them goes, crumbling or smashed; or a smashed one's test is made */
export type PillarLossEdit =
  | { kind: "lose"; pillarId: string; smashed: boolean }
  | { kind: "testMade" };

/** Whether something from the socket is one */
export function isPillarLossEdit(x: unknown): x is PillarLossEdit {
  if (x === null || typeof x !== "object" || Array.isArray(x)) return false;
  const edit = x as Record<string, unknown>;
  if (edit["kind"] === "testMade") return Object.keys(edit).length === 1;
  return (
    edit["kind"] === "lose" &&
    Object.keys(edit).length === 3 &&
    typeof edit["pillarId"] === "string" &&
    edit["pillarId"].length > 0 &&
    typeof edit["smashed"] === "boolean"
  );
}
