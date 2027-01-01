import { css, cx } from "../../styled-system/css";
import { displayText, sectionHeading } from "../../styled-system/recipes";

/** A section's heading on the page for setting up a new world. */
export const newWorldHeading = cx(
  sectionHeading(),
  displayText({ size: "lg" }),
  css({
    width: "100%",
    margin: 0,
    padding: "0.25em 0",
  }),
);
