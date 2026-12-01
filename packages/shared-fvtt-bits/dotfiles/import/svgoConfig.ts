import type { Config } from "svgo";

/**
 * How we optimise SVGs, both those SVGR inlines as React components and those
 * served as files. This means we can keep SVGs straight from Inkscape with all
 * the extra stuff, but they get minified for use.
 */
export const svgoConfig: Config = {
  plugins: [
    {
      name: "preset-default",
      params: {
        overrides: {
          // SVGO strips the viewBox when it matches the width and height, which
          // stops the SVG scaling when we size it with CSS. We always want to
          // be able to size these things.
          removeViewBox: false,
        },
      },
    },
    // converts `style=color:red` to color=red
    {
      name: "convertStyleToAttrs",
    },
    // and then we change every color to `currentColor` which means it inherits
    // the color from the parent element, so we can use it inline with text
    // (like an icon) or set a CSS color on the SVG when we render it.
    {
      name: "convertColors",
      params: {
        currentColor: true,
      },
    },
  ],
};
