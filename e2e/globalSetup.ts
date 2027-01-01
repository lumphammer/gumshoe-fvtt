import {
  type APIRequestContext,
  type Browser,
  chromium,
  type FullConfig,
  type Page,
  request,
} from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

import {
  browserArgs,
  buildPath,
  type FoundryServer,
  foundryServers,
  worldId,
} from "./config.ts";
import { clientSettings, joinAs, waitForGameReady } from "./foundry.ts";
import { gmNames, saveGMPool } from "./gmPool.ts";

/**
 * Where Foundry's front page redirects to: "setup" when no world is running,
 * "join" or "game" when one is, "license" or "auth" when it needs a human.
 */
async function getFoundryState(api: APIRequestContext) {
  const response = await api.get("/", { maxRedirects: 0 });
  const location = response.headers()["location"] ?? "";
  return location.split("/").at(-1) ?? "";
}

async function waitForFoundryState(api: APIRequestContext, wanted: string) {
  const deadline = Date.now() + 30_000;
  let state = "";
  while (Date.now() < deadline) {
    state = await getFoundryState(api);
    if (state === wanted) return;
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw new Error(`Foundry never reached "${wanted}" (stuck at "${state}")`);
}

/** POST a setup action, the way Foundry's own setup screens do. */
async function postAction(
  api: APIRequestContext,
  route: string,
  data: Record<string, unknown>,
) {
  const response = await api.post(route, { data });
  const body = await response.json().catch(() => ({}));
  if (!response.ok() || body.error) {
    throw new Error(
      `POST ${route} ${JSON.stringify(data)} failed: ${body.error ?? response.status()}`,
    );
  }
  return body;
}

/**
 * A page for setting up a server, with the canvas off like the tests' (in
 * software, several canvases loading at once take far longer)
 */
function newSetupPage(browser: Browser, server: FoundryServer) {
  return browser.newPage({
    baseURL: server.url,
    storageState: {
      cookies: [],
      origins: [
        {
          origin: new URL(server.url).origin,
          localStorage: clientSettings(false),
        },
      ],
    },
  });
}

async function joinAsGamemaster(page: Page) {
  await joinAs(page, "Gamemaster");
  // every server is setting up at once, each loading a new world
  await waitForGameReady(page, 90_000);
}

async function deleteWorld(api: APIRequestContext) {
  // just after a world shuts down, its databases may still be writing files,
  // and deleting it fails with ENOTEMPTY, so try a few times
  for (let attempt = 1; ; attempt++) {
    try {
      await postAction(api, "/setup", {
        action: "uninstallPackage",
        type: "world",
        id: worldId,
      });
      return;
    } catch (e) {
      if (String(e).includes("does not exist")) return;
      if (attempt === 20) throw e;
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
  }
}

/**
 * Copy `build/` into the server's systems folder. It has to be a copy, not a
 * symlink: compendium packs are LevelDB databases, which only one process can
 * open at a time, so a Foundry you're developing against can't share them.
 * Call this while no world is running, so the packs are closed.
 */
function installSystem(dataPath: string) {
  if (!fs.existsSync(dataPath)) {
    // a server elsewhere runs whatever it has, which isn't what was asked for
    if (process.env["E2E_BUILD_PATH"]) {
      throw new Error(
        `E2E_BUILD_PATH is set, but can't be installed: no data folder at ${dataPath}`,
      );
    }
    return;
  }
  const systemPath = path.join(dataPath, "Data/systems/investigator");
  const manifest = (dir: string) =>
    fs.readFileSync(path.join(dir, "system.json"), "utf8");
  if (!fs.existsSync(path.join(buildPath, "system.json"))) {
    throw new Error("There's no build to test; run `pnpm build` first.");
  }
  const manifestChanged =
    fs.existsSync(systemPath) && manifest(systemPath) !== manifest(buildPath);
  fs.rmSync(systemPath, { recursive: true, force: true });
  fs.cpSync(buildPath, systemPath, { recursive: true });
  if (manifestChanged) {
    // Foundry reads system.json (document types and so on) when it starts
    throw new Error(
      "system.json has changed, so Foundry needs a restart: " +
        "`pnpm e2e:foundry restart`, then run the tests again.",
    );
  }
}

/**
 * Check the modules the tests use are installed (`scripts/e2e-foundry.sh`
 * installs them when it starts Foundry).
 */
function checkModules(dataPath: string) {
  if (!fs.existsSync(dataPath)) return;
  const missing = ["babele", "lib-wrapper"].filter(
    (id) =>
      !fs.existsSync(path.join(dataPath, "Data/modules", id, "module.json")),
  );
  if (missing.length > 0) {
    throw new Error(
      `The test Foundry is missing modules the tests use (${missing.join(", ")}): ` +
        "`pnpm e2e:foundry restart` installs them.",
    );
  }
}

/**
 * Throw away the test world, create a fresh one, and launch it.
 */
async function resetWorld(browser: Browser, server: FoundryServer) {
  const foundryUrl = server.url;
  const api = await request.newContext({
    baseURL: foundryUrl,
    // Foundry rejects cross-site POSTs, so look like one of its own pages
    extraHTTPHeaders: { Origin: new URL(foundryUrl).origin },
  });
  try {
    let state: string;
    try {
      state = await getFoundryState(api);
    } catch (e) {
      throw new Error(
        `Can't reach Foundry at ${foundryUrl}. Start it with ` +
          "`pnpm e2e:foundry up` (or set E2E_FOUNDRY_URL).",
        { cause: e },
      );
    }
    if (state === "license" || state === "auth") {
      throw new Error(
        `Foundry at ${foundryUrl} wants a ${state === "license" ? "licence" : "admin password"}; ` +
          "the tests need one that's licensed and has no admin password.",
      );
    }
    if (state === "join" || state === "game") {
      // without an admin password, only a GM can shut the world down
      const page = await newSetupPage(browser, server);
      await joinAsGamemaster(page);
      // what `game.shutDown()` sends, without its "other users are
      // connected" dialog, which would wait for ever if an earlier run's
      // browsers are still connected (e.g. after it was killed)
      await page.evaluate(() =>
        fetch(foundry.utils.getRoute("setup"), {
          method: "POST",
          body: new URLSearchParams({ action: "worldShutdown" }),
          redirect: "manual",
        }),
      );
      await page.close();
      await waitForFoundryState(api, "setup");
    }
    await deleteWorld(api);
    // deleting the world only succeeds once Foundry has closed its databases,
    // and in practice the packs are closed by then too (copying any earlier
    // made Foundry find them broken and repair them)
    installSystem(server.dataPath);
    await postAction(api, "/create", {
      action: "createWorld",
      id: worldId,
      title: "INVESTIGATOR e2e tests",
      system: "investigator",
      launch: true,
    });
    await waitForFoundryState(api, "join");
  } finally {
    await api.dispose();
  }
}

/**
 * Give a server a fresh world, log in to it as the Gamemaster, and save the
 * session for the tests to reuse.
 */
async function setUpServer(browser: Browser, server: FoundryServer) {
  await resetWorld(browser, server);
  const page = await newSetupPage(browser, server);
  await joinAsGamemaster(page);
  // the system sets up a new world (e.g. its preset's settings) after the
  // game is ready, and closing the page would cut that short
  await page.waitForFunction(
    () => game.settings.get("investigator", "firstRun" as never) === false,
  );
  await page.evaluate(async () => {
    // These are client settings, kept in localStorage, so they're saved in
    // the storage state with the session cookie.
    // Mark the welcome tour as finished so it doesn't start. (Tour#complete
    // waits for the tour to play through.)
    const welcome = game.tours.get("core.welcome");
    await game.settings.set("core", "tourProgress", {
      core: { welcome: welcome?.steps.length ?? 0 },
    });
    // No canvas means no WebGL, so no "no hardware acceleration" warning,
    // and pages load faster.
    await game.settings.set("core", "noCanvas", true);
    // A world setting: say no to usage stats, so the offer never opens over
    // a test. (usageStats.spec.ts asks again.)
    await game.settings.set(
      "investigator",
      "usageStatsConsent" as never,
      "no" as never,
    );
    // A world setting: the preset's chosen, so there's no badge.
    // (newWorlds.spec.ts puts it back.)
    await game.settings.set(
      "investigator",
      "awaitingPresetChoice" as never,
      false as never,
    );
    await game.settings.set(
      "investigator",
      "showNewWorldPage" as never,
      false as never,
    );
    // A world setting: no scrolling text over tokens when their actors
    // change. It animates on, and the next test switching scene tears the
    // canvas down under it, so PIXI throws into that test.
    await game.settings.set("core", "scrollingStatusText", false);
    // Foundry's tips for a new world are whispered to this Gamemaster, so the
    // others can't see them. Foundry's chat log marks its oldest message even
    // when it can't see it, and clearing the chat leaves that mark on a
    // deleted message, so the log renders every message a second time.
    await ChatMessage.deleteDocuments([], { deleteAll: true });
  });
  // the other Gamemasters, for the tests' page to switch between
  const users = await page.evaluate(async (names) => {
    await User.createDocuments(
      names.map((name) => ({ name, role: CONST.USER_ROLES.GAMEMASTER })),
    );
    return names.map((name) => ({ id: game.users.getName(name)!.id, name }));
  }, gmNames.slice(1));
  const gmId = await page.evaluate(() => game.user.id);
  saveGMPool(server, [{ id: gmId, name: gmNames[0] }, ...users], gmId);
  await page.context().storageState({ path: server.gmStorageStatePath });
  await page.close();
}

export default async function globalSetup(_config: FullConfig) {
  for (const server of foundryServers) checkModules(server.dataPath);
  const browser = await chromium.launch({ args: browserArgs });
  try {
    // all at once, but let them all finish (or fail) before reporting
    const results = await Promise.allSettled(
      foundryServers.map((server) => setUpServer(browser, server)),
    );
    const failures = results.flatMap((result, n) =>
      result.status === "rejected"
        ? [{ url: foundryServers[n].url, reason: result.reason as unknown }]
        : [],
    );
    if (failures.length === 0) return;
    // the same problem everywhere (e.g. no build) only needs saying once
    const messages = new Set(failures.map(({ reason }) => String(reason)));
    if (messages.size === 1) throw failures[0].reason;
    throw new Error(
      failures.map(({ url, reason }) => `${url}: ${String(reason)}`).join("\n"),
    );
  } finally {
    await browser.close();
  }
}
