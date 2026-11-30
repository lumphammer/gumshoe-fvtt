import { css, cx } from "../../styled-system/css";

const iconClass = css({
  display: "inline-block",
  flex: "[none]",
  width: "[1em]",
  height: "[1em]",
  verticalAlign: "middle",
});

/**
 * An ability category's icon, drawn as a mask in the current text colour, so
 * it follows the theme (only the image's shape matters). Without an icon, it's
 * an empty space the same size, so names beside it stay lined up.
 */
export const AbilityCategoryIcon = ({
  name,
  iconPath,
  className,
}: {
  /** the category's name, for screen readers and tooltips */
  name: string;
  iconPath: string | undefined;
  className?: string;
}) => {
  if (!iconPath) {
    return <span aria-hidden className={cx(iconClass, className)} />;
  }
  const url = `url(${JSON.stringify(iconPath)})`;
  return (
    <span
      role="img"
      aria-label={name}
      title={name}
      className={cx(
        iconClass,
        css({
          backgroundColor: "[currentColor]",
          maskSize: "contain",
          maskRepeat: "no-repeat",
          maskPosition: "center",
        }),
        className,
      )}
      style={{ maskImage: url, WebkitMaskImage: url }}
    />
  );
};

AbilityCategoryIcon.displayName = "AbilityCategoryIcon";
