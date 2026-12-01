import { readFileSync } from "fs";
import { resolve } from "path";
import { describe, expect, test } from "vitest";

import { findSvgs, optimiseSvg, svgFolders } from "./vitePluginOptimisedSvgs";

const svgs = [...findSvgs(svgFolders, resolve(__dirname))];

describe("optimised SVGs", () => {
  test("finds the ability icons", () => {
    expect(svgs.map(([fileName]) => fileName)).toContain(
      "assets/icons/ability/fist.svg",
    );
  });

  test.each(svgs)(
    "%s loses Inkscape's extras but keeps its viewBox",
    (_, sourcePath) => {
      const svg = optimiseSvg(readFileSync(sourcePath, "utf8"), sourcePath);
      expect(svg).not.toMatch(/inkscape|sodipodi/);
      expect(svg).toMatch(/viewBox="[^"]+"/);
      expect(svg.length).toBeLessThan(2000);
    },
  );
});
