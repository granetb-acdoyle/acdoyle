import { GLYPHS, type GlyphName } from "./glyphs";

const ORDER: GlyphName[] = ["pipe", "magnifier", "deerstalker", "bowler", "purse"];
const STEP = 120; // px between glyphs; five of them make one 600px repeat
const ROW = 96;
const SIZE = 50;
const ROWS = 24; // covers a 2300px-tall window

const TILE = `url("data:image/svg+xml,${encodeURIComponent(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${STEP * ORDER.length}" height="${ROW}" fill="#2b463d">${ORDER.map(
    (name, i) =>
      `<g transform="translate(${i * STEP + (STEP - SIZE) / 2} ${(ROW - SIZE) / 2}) scale(${SIZE / 64})">${GLYPHS[name]}</g>`
  ).join("")}</svg>`
)}")`;

/** Study wallpaper: rows of silhouettes, each drifting against its neighbours. */
export default function Wallpaper() {
  return (
    <div className="wallpaper" aria-hidden="true">
      {Array.from({ length: ROWS }, (_, i) => (
        <div
          key={i}
          className="wallpaper-row"
          style={{
            backgroundImage: TILE,
            backgroundPositionX: `${(i * 220) % 600}px`,
          }}
        />
      ))}
    </div>
  );
}
