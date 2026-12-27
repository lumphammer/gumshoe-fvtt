import { css } from "../../styled-system/css";

/**
 * For the chat message (not just the card in it) of something that's still
 * going on, such as a contest: it's easy to lose among the tests made in it.
 * Stripes, in place of Foundry's parchment.
 */
export const liveCardClass = css({
  "--color1": "oklch(0.90 0.17 105)",
  "--color2": "oklch(0.90 0.17 60)",
  "--angle": "45deg",

  backgroundImage: `
    repeating-linear-gradient(
      var(--angle),
      var(--color1),
      var(--color1) 20px,
      var(--color2) 20px,
      var(--color2) 40px
    )`,
  borderColor: "[#b8620b]",
  boxShadow: "[0 0 6px 1px oklch(0.84 0.17 87 / 70%)]",
});
