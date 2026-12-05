import type { Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

import type { FoundryServer } from "./config.ts";

// Foundry gives each user the world's data at most once every 6 seconds (the
// "world" socket handler in its dist/packages/world.mjs): a page that loads
// the game sooner is told to retry, and waits (`Game.getData`). Global setup
// loads the game just before the first test, and some tests reload it over
// and over. So the Gamemaster's page is any of a few Gamemasters: each load
// logs in as whichever loaded longest ago. (Nothing here cares which.)

/** The Gamemasters: the world's own, then the ones global setup adds. */
export const gmNames = [
  "Gamemaster",
  "Gamemaster 2",
  "Gamemaster 3",
  "Gamemaster 4",
];

/** Foundry's `World.#o` */
const worldDataInterval = 6_000;

/** A server's Gamemasters, and when each last loaded the game. */
type GMPool = {
  users: { id: string; name: string }[];
  /** When each user's last load finished (so after its request), by id */
  loadedAt: Record<string, number>;
};

function readPool(server: FoundryServer): GMPool {
  return JSON.parse(fs.readFileSync(server.gmPoolPath, "utf8")) as GMPool;
}

function writePool(server: FoundryServer, pool: GMPool) {
  // (a fresh checkout has no .auth yet)
  fs.mkdirSync(path.dirname(server.gmPoolPath), { recursive: true });
  fs.writeFileSync(server.gmPoolPath, JSON.stringify(pool, null, 2));
}

/**
 * Save a server's Gamemasters (in a file, as each worker, and a worker that
 * replaces one, needs them), with the one global setup has just loaded as.
 */
export function saveGMPool(
  server: FoundryServer,
  users: GMPool["users"],
  loadedId: string,
) {
  writePool(server, { users, loadedAt: { [loadedId]: Date.now() } });
}

/** The Gamemaster pages, and their servers */
const gmPageServers = new WeakMap<Page, FoundryServer>();

/** Load the game in this Gamemaster's page with the pool (`loadGame`) */
export function useGMPool(page: Page, server: FoundryServer) {
  gmPageServers.set(page, server);
}

/**
 * Load (or reload) the game in a page. A Gamemaster's page logs in as the
 * Gamemaster who loaded longest ago first, so Foundry doesn't make it wait.
 */
export async function loadGame(
  page: Page,
  load: () => Promise<unknown>,
  waitForGame: (page: Page) => Promise<void>,
) {
  const server = gmPageServers.get(page);
  if (!server) {
    await load();
    await waitForGame(page);
    return;
  }
  const pool = readPool(server);
  const loadedAt = (id: string) => pool.loadedAt[id] ?? 0;
  const [user] = [...pool.users].sort(
    (a, b) => loadedAt(a.id) - loadedAt(b.id),
  );
  // all of them loaded recently: wait, rather than be told to
  const wait = loadedAt(user.id) + worldDataInterval - Date.now();
  if (wait > 0) await new Promise((resolve) => setTimeout(resolve, wait));
  // logs this browser's session in as them; the page in the game stays
  // connected as before until it loads again
  const response = await page.request.post("/join", {
    data: { userId: user.id, password: "", action: "join" },
    // Foundry rejects cross-site POSTs
    headers: { Origin: new URL(server.url).origin },
  });
  if (!response.ok()) {
    throw new Error(
      `Couldn't log in as ${user.name}: ${response.status()} ${await response.text()}`,
    );
  }
  await load();
  await waitForGame(page);
  pool.loadedAt[user.id] = Date.now();
  writePool(server, pool);
}
