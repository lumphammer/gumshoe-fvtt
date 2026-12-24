import { describe, expect, it } from "vitest";

import { baseThemes } from "./baseThemes";

describe("the built-in themes", () => {
  // a themed root isn't always in a window of ours, so nothing the theme
  // puts on the window's frame is sure to be there (docs/theming.md)
  it.each(Object.entries(baseThemes))(
    "%s's palette only uses itself",
    (_, { palette }) => {
      const others = Object.values(palette).flatMap(
        (value) => String(value).match(/var\(\s*--(?!inv-)[\w-]+/g) ?? [],
      );
      expect(others).toEqual([]);
    },
  );
});
