// Changing several documents in one request

import type { AbilityItem } from "../module/items/exports";

/** The bits of a batch's operations we look at. Preparing one can empty it. */
export interface BatchOperation {
  action: "create" | "update";
  documentName: "Actor" | "Item" | "ChatMessage";
  updates?: object[];
  data?: object[];
  parent?: Actor | TokenDocument | null;
  dryRun?: boolean;
  noHook?: boolean;
}

/** An update to an ability's pool, for a batch */
export const poolUpdate = (
  ability: AbilityItem,
  pool: number,
): BatchOperation => ({
  action: "update",
  documentName: "Item",
  updates: [{ _id: ability.id, system: { pool } }],
  parent: ability.parent,
});

const modifyBatch = (operations: BatchOperation[]) =>
  foundry.documents.modifyBatch(
    operations as unknown as Parameters<
      typeof foundry.documents.modifyBatch
    >[0],
  );

/**
 * Make several changes in one request: they're all made, or none are, so
 * points can't be lost or doubled part-way.
 *
 * If a hook cancels one, Foundry quietly sends the rest, so there's a dry run
 * first: that runs the hooks, which leaves the operations as they'd be sent,
 * and empties any that aren't allowed. Then they're sent without running the
 * hooks again.
 */
export async function changeTogether(
  operations: BatchOperation[],
): Promise<void> {
  for (const operation of operations) operation.dryRun = true;
  await modifyBatch(operations);
  if (operations.some(({ updates, data }) => !(updates ?? data)?.length)) {
    throw new Error("One of a batch of changes was cancelled");
  }
  for (const operation of operations) {
    delete operation.dryRun;
    operation.noHook = true;
  }
  await modifyBatch(operations);
}
