// Drives: resisting one costs Stability, and obeying one gives some back
// (Trail of Cthulhu 2e, PG p. 109). The GM says whether each time is a hard
// driver (moving the plot along) or a soft one. Pure functions: keep Foundry
// out of this file.

import { getPoolWithPoints } from "../refreshes/rules";

export const driverKinds = ["hard", "soft"] as const;

export type DriverKind = (typeof driverKinds)[number];

export const driveChoices = ["resist", "obey"] as const;

export type DriveChoice = (typeof driveChoices)[number];

/**
 * What resisting or obeying does to the Stability pool. Resisting a hard
 * driver costs 4, or a third of the pool if that's more (rounded down: the
 * book doesn't say); a soft one, 2. Obeying gives back 2 or 1. There's no
 * test.
 */
export function getDriveChange(
  kind: DriverKind,
  choice: DriveChoice,
  pool: number,
): number {
  if (choice === "obey") return kind === "hard" ? 2 : 1;
  return kind === "hard" ? -Math.max(4, Math.floor(pool / 3)) : -2;
}

/**
 * The Stability pool after resisting or obeying: what obeying gives back
 * never takes it past what it refreshes to (its rating), or brings it down
 */
export function getPoolAfterDrive(
  kind: DriverKind,
  choice: DriveChoice,
  pool: number,
  target: number,
): number {
  const change = getDriveChange(kind, choice, pool);
  return change > 0 ? getPoolWithPoints(pool, change, target) : pool + change;
}
