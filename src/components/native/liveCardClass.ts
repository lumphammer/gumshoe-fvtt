import { css } from "../../styled-system/css";

/**
 * For the chat message (not just the card in it) of something that's still
 * going on, such as a contest: it's easy to lose among the tests made in it.
 * Foundry's parchment, tinted, as it does itself for whispers and emotes.
 */
export const liveCardClass = css({
  // dyes the parchment that's there. (Repeating it here wouldn't work: its
  // `url()` is relative to Foundry's stylesheet.)
  // backgroundColor: "[#ffd98c]",
  "--color1": "oklch(0.90 0.17 105)",
  "--color2": "oklch(0.90 0.17 60)",
  "--angle": "45deg",

  backgroundImage: `
    /* top-to-bottom shading */

    /* chevron */
    repeating-linear-gradient(
        var(--angle),
        var(--color1),
        var(--color1) 20px,
        var(--color2) 20px,
        var(--color2) 40px
      ),
    repeating-linear-gradient(
      var(--angle),
      var(--color1),
      var(--color1) 20px,
      var(--color2) 20px,
      var(--color2) 40px
    )`,

  backgroundBlendMode: "normal",
  borderColor: "[#b8620b]",
  boxShadow: "[0 0 6px 1px oklch(0.84 0.17 87 / 70%)]",
});
