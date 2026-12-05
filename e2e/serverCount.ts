import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";

// How many Foundry servers (and so test workers) to run. It's shared by
// e2e/config.ts and scripts/e2e-foundry.sh (which runs this file), so they
// agree. Plain TypeScript Node can run: no imports from the rest of the system.

/**
 * The machine's physical cores. Each worker keeps two or three threads busy
 * (Chromium drawing in software, and its Foundry), and hyperthreads add
 * little to that, so cores count, not threads.
 */
function physicalCores(): number {
  const threads = os.availableParallelism();
  try {
    if (process.platform === "linux") {
      // a core is a (package, core id) pair; each of its threads lists it
      const cpuinfo = fs.readFileSync("/proc/cpuinfo", "utf8");
      const cores = new Set<string>();
      for (const block of cpuinfo.split("\n\n")) {
        const field = (name: string) =>
          new RegExp(`^${name}\\s*:\\s*(.*)$`, "m").exec(block)?.[1];
        const core = field("core id");
        if (core !== undefined) cores.add(`${field("physical id")}:${core}`);
      }
      if (cores.size > 0) return Math.min(cores.size, threads);
    } else if (process.platform === "darwin") {
      const cores = Number(
        execFileSync("sysctl", ["-n", "hw.physicalcpu"], { encoding: "utf8" }),
      );
      if (cores > 0) return Math.min(cores, threads);
    }
  } catch {
    // fall through to a guess
  }
  return Math.max(1, Math.floor(threads / 2));
}

/** Roughly what a server and its worker's Chromium take, with headroom */
const bytesPerServer = 2 * 1024 ** 3;

/**
 * Half the physical cores, as many as the memory holds: the fastest on the
 * machines we've measured (3 on a 6-core laptop; 8 on a 16-core desktop,
 * where more made each test slower and the run no faster). Set
 * `E2E_FOUNDRY_SERVERS` to choose.
 */
export function defaultServerCount(): number {
  const byCores = Math.floor(physicalCores() / 2);
  const byMemory = Math.floor(os.totalmem() / bytesPerServer);
  return Math.max(1, Math.min(byCores, byMemory));
}

export function serverCount(): number {
  const fromEnv = process.env["E2E_FOUNDRY_SERVERS"];
  return fromEnv ? Number(fromEnv) : defaultServerCount();
}

if (import.meta.main) console.log(serverCount());
