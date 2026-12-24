import { css } from "../../styled-system/css";

/**
 * For the chat message (not just the card in it) of something that's still
 * going on, such as a contest: it's easy to lose among the tests made in it.
 * Foundry's parchment, tinted, as it does itself for whispers and emotes.
 */
export const liveCardClass = css({
  // dyes the parchment that's there. (Repeating it here wouldn't work: its
  // `url()` is relative to Foundry's stylesheet.)
  backgroundColor: "[#ffd98c]",
  backgroundBlendMode: "multiply",
  borderColor: "[#b8620b]",
  boxShadow: "[0 0 6px 1px rgb(255 150 20 / 0.7)]",
});
