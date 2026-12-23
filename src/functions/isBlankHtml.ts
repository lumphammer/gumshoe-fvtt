/**
 * Whether some rich text has nothing in it: an emptied editor can leave
 * paragraphs and line breaks behind. Only plain text formatting is seen
 * through, so anything else (an image, a table, a secret block) counts as
 * something, even without text.
 */
export function isBlankHtml(html: string): boolean {
  return (
    html
      .replace(
        /<\/?(p|br|div|span|h[1-6]|strong|b|em|i|u|s|ul|ol|li|blockquote)(\s[^>]*)?\/?>/gi,
        "",
      )
      .replace(/&nbsp;|&#160;|&#xa0;/gi, "")
      .trim() === ""
  );
}
