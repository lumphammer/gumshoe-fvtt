import { css, cx } from "../../styled-system/css";

const iconClass = css({
  display: "inline-block",
  flex: "[none]",
  width: "[1em]",
  height: "[1em]",
  verticalAlign: "middle",
});

const maskClass = css({
  backgroundColor: "[currentColor]",
  // forced colours would otherwise swap the fill for the background colour,
  // and the icon would vanish (currentColor is still the forced text colour)
  forcedColorAdjust: "none",
  maskSize: "contain",
  maskRepeat: "no-repeat",
  maskPosition: "center",
});

const maskStyle = (iconPath: string) => {
  const url = `url(${JSON.stringify(iconPath)})`;
  return { maskImage: url, WebkitMaskImage: url };
};

/**
 * An ability category's icon, drawn as a mask in the current text colour, so
 * it follows the theme (only the image's shape matters). Without an icon, it's
 * an empty space the same size, so names beside it stay lined up.
 */
export const AbilityCategoryIcon = ({
  name,
  iconPath,
  decorative = false,
  className,
}: {
  /** the category's name, for screen readers and tooltips */
  name: string;
  iconPath: string | undefined;
  /** when the name is shown beside it anyway (so it would be said twice) */
  decorative?: boolean;
  className?: string;
}) => {
  if (!iconPath) {
    return <span aria-hidden className={cx(iconClass, className)} />;
  }
  const labelling = decorative
    ? { "aria-hidden": true }
    : { role: "img", "aria-label": name, title: name };
  return (
    <span
      {...labelling}
      className={cx(iconClass, maskClass, className)}
      style={maskStyle(iconPath)}
    />
  );
};

AbilityCategoryIcon.displayName = "AbilityCategoryIcon";
