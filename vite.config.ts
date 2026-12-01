/// <reference types="vitest" />
import { defineConfig } from "vite";

import packageManifest from "./package.json" with { type: "json" };
// see https://vite.dev/config/#configuring-vite
// loading from the package `@lumphammer/shared-fvtt-bits` is possible but
// requires extra config and breaks vitest
import { createViteUserConfig } from "./packages/shared-fvtt-bits/dotfiles/import/createViteUserConfig.ts";
import systemManifest from "./public/system.json" with { type: "json" };
import { vitePluginFontsource } from "./src/vitePluginFontsource.ts";
import { vitePluginOptimisedSvgs } from "./src/vitePluginOptimisedSvgs.ts";
import { vitePluginThirdPartyLicenses } from "./src/vitePluginThirdPartyLicenses.ts";

const config = defineConfig(({ mode }) => {
  const userConfig = createViteUserConfig({
    mode,
    foundryPackageId: systemManifest.id,
    packageType: "system",
    importMetaUrl: import.meta.url,
    plugins: [
      vitePluginFontsource(),
      vitePluginOptimisedSvgs(),
      vitePluginThirdPartyLicenses(),
    ],
    // plain React: styles are Panda's (docs/theming.md), so no `css` prop
    jsxImportSource: "react",
    // every component and hook, except those marked `"use no memo"`, which
    // read Foundry's mutable state during render on purpose (see
    // docs/immutable-data.md)
    reactCompiler: { compilationMode: "infer" },
  });
  // the browsers our CSS needs anyway (relative colours, `oklch(from …)`), so
  // the minifier leaves newer CSS alone. Vite's default target would
  // polyfill `light-dark()` with variables set only where a stylesheet
  // declares `color-scheme`, but a themed root sets it inline
  userConfig.build = {
    ...userConfig.build,
    cssTarget: ["chrome123", "edge123", "firefox128", "safari18"],
  };
  // `pnpm build:profiling`: React's profiling build, which records render
  // durations for the render-timing benchmarks (e2e/renderTiming.bench.ts)
  if (process.env["PROFILE_REACT"]) {
    userConfig.resolve = {
      ...userConfig.resolve,
      alias: [
        { find: /^react-dom\/client$/, replacement: "react-dom/profiling" },
      ],
    };
  }
  // typechecking with tsgo in vitest is problematique rn - I can't get vitest
  // to find tests by setting .checker to the path to the executable. I've tried
  // `tsgo`, `./node_modules/.bin/tsgo`, anmd `../node_modules/.bin/tsgo`
  // (accounting for root dir being `src`.) I'd rather keep everything on the
  // same checker so I can use `@ts-expect-error` in places where tsgo has
  // issues and be alerted when they're fixed.
  userConfig.test = {
    ...userConfig.test,

    // uncomment this to disable type checks
    // currently seeing circularities under vitest typechecks 2025-11-17
    typecheck: {
      ...userConfig.test?.typecheck,
      enabled: true,
    },

    // paths are relative to `root` in the main `vite.config.ts`
    projects: [
      {
        extends: "../vite.config.ts",
        test: { name: packageManifest.name },
      },
      "../packages/*",
    ],
  };
  return userConfig;
});

export default config;
