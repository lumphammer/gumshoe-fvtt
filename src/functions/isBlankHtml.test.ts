import { expect, it } from "vitest";

import { isBlankHtml } from "./isBlankHtml";

it.each([
  ["", true],
  ["<p></p>", true],
  ["<p><br></p>\n<p>&nbsp;</p>", true],
  ['<p class="x"><strong> </strong><br /></p>', true],
  ["<p>His sister</p>", false],
  ["plain", false],
  ["<p>0</p>", false],
  ['<p><img src="map.webp"></p>', false],
  ['<section class="secret"></section>', false],
])("%j: %s", (html, expected) => {
  expect(isBlankHtml(html)).toBe(expected);
});
