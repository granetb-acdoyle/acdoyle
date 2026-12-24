/**
 * Flat silhouettes, drawn on a 64x64 grid. One set feeds both the scrolling
 * wallpaper and the book covers.
 */
export const GLYPHS = {
  pipe: `<path d="M5 20h21a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1v10c0 3 2 4 5 2 9-7 13-16 27-17a2 2 0 0 1 2 2v1a2 2 0 0 1-2 2c-10 1-14 8-20 17-4 7-9 11-16 11C11 53 6 46 6 37V25a1 1 0 0 1-1-1z"/>`,
  magnifier: `<path fill-rule="evenodd" d="M25 5a20 20 0 1 0 0 40 20 20 0 0 0 0-40zm0 6a14 14 0 1 1 0 28 14 14 0 0 1 0-28z"/><path d="M38.5 43.5l5-5 15.5 14.5a3.6 3.6 0 0 1-5.5 5.5z"/><path d="M16 24a9 9 0 0 1 8-8v3a6 6 0 0 0-5 5z"/>`,
  deerstalker: `<path fill-rule="evenodd" d="M12 40c0-15 7-24 20-24s20 9 20 24zM21 40h2.5c0-8 2.5-13 8.5-15.5 6 2.5 8.5 7.5 8.5 15.5H43c0-9.5-3.5-15.5-11-18.5-7.5 3-11 9-11 18.5z"/><path d="M53 38c5 1 9 5 10 11-7 0-12-3-16-7h6zM11 38C6 39 2 43 1 49c7 0 12-3 16-7h-6z"/><path d="M30.5 11.5L21 6.5v9.5zM33.5 11.5l9.5-5V16z"/><circle cx="32" cy="12" r="3"/>`,
  bowler: `<path d="M14 32c0-14 6-21 18-21s18 7 18 21z"/><path d="M14 34h36v5H14z"/><path d="M3 34c3 4 6 5 9 5v2h40v-2c3 0 6-1 9-5 1 8-5 14-13 14H16C8 48 2 42 3 34z"/>`,
  purse: `<path d="M21 6c4 3 7-1 11-1s7 4 11 1l-5 11H26z"/><path d="M24 19h16v3.5H24z"/><path fill-rule="evenodd" d="M25 24.5h14c10 7 16 14 16 22 0 8-7 12-23 12S9 54.5 9 46.5c0-8 6-15 16-22zM32 33a9.5 9.5 0 1 0 0 19 9.5 9.5 0 0 0 0-19zm0 3a6.5 6.5 0 1 1 0 13 6.5 6.5 0 0 1 0-13z"/>`,
} as const;

export type GlyphName = keyof typeof GLYPHS;

export function Glyph({ name, className }: { name: GlyphName; className?: string }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="currentColor"
      className={className}
      aria-hidden="true"
      dangerouslySetInnerHTML={{ __html: GLYPHS[name] }}
    />
  );
}
