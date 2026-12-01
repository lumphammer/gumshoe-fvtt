import { readdirSync, readFileSync } from "fs";
import { resolve } from "path";
import { optimize } from "svgo";
import type { PluginOption } from "vite";

import { svgoConfig } from "../packages/shared-fvtt-bits/dotfiles/import/svgoConfig.ts";

/**
 * Folders of SVGs to optimise, relative to `src/` (the source) and to the
 * build directory (where they're served).
 */
export type SvgFolder = { from: string; to: string };

export const svgFolders: SvgFolder[] = [
  { from: "assets/icons/ability", to: "assets/icons/ability" },
];

export function optimiseSvg(svg: string, path: string) {
  return optimize(svg, { ...svgoConfig, path }).data;
}

/** Map each served file name to its source file. */
export function findSvgs(folders: SvgFolder[], srcDir: string) {
  const files = new Map<string, string>();
  for (const { from, to } of folders) {
    const dir = resolve(srcDir, from);
    for (const name of readdirSync(dir)) {
      if (name.endsWith(".svg")) files.set(`${to}/${name}`, resolve(dir, name));
    }
  }
  return files;
}

/**
 * Serve SVGs we keep as Inkscape originals (so we can go on editing them),
 * optimised by SVGO with the same config SVGR uses for the SVGs we inline.
 * Anything in `public/` is copied as it is, so the originals live in `src/`.
 */
export function vitePluginOptimisedSvgs({
  folders = svgFolders,
}: { folders?: SvgFolder[] } = {}): PluginOption {
  let srcDir = process.cwd();
  let base = "/";
  return {
    name: "optimised-svgs",

    configResolved(config) {
      srcDir = config.root;
      base = config.base;
    },

    configureServer(server) {
      // optimised on each request, so a save in Inkscape shows on reload
      server.middlewares.use((req, res, next) => {
        const path = req.url?.split("?")[0] ?? "";
        if (!path.startsWith(base)) return next();
        const sourcePath = findSvgs(folders, srcDir).get(
          path.slice(base.length),
        );
        if (sourcePath === undefined) return next();
        res.setHeader("Content-Type", "image/svg+xml");
        res.end(optimiseSvg(readFileSync(sourcePath, "utf8"), sourcePath));
      });
    },

    generateBundle() {
      for (const [fileName, sourcePath] of findSvgs(folders, srcDir)) {
        this.emitFile({
          type: "asset",
          fileName,
          source: optimiseSvg(readFileSync(sourcePath, "utf8"), sourcePath),
        });
      }
    },
  };
}
