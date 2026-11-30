// Generates every Linewatch icon from one SVG design.
//   node scripts/generate-icons.mjs        (run from web/)
// Uses sharp, which ships with Next.js. Re-run after changing the design below.
//
// Outputs:
//   app/icon.svg            browser tab icon (vector, any size)
//   app/favicon.ico         16/32/48 px for older browsers
//   app/apple-icon.png      180 px iPhone/iPad home screen (full-bleed; iOS rounds the corners)
//   public/icons/icon-192.png, icon-512.png            manifest "any" icons (rounded square)
//   public/icons/maskable-192.png, maskable-512.png    manifest "maskable" icons (full bleed,
//                                                       ball inside the 80% safe zone)

import { mkdirSync, writeFileSync } from "node:fs";
import sharp from "sharp";

const BLUE = "#256abf"; // brand blue, a step darker than the UI accent so the white ball pops
const RED = "#d03b3b";

/**
 * @param {object} o
 * @param {boolean} o.rounded  rounded-square background (false = full-bleed square)
 * @param {number} o.ballR     ball radius in a 512 box
 */
function iconSvg({ rounded, ballR }) {
  const c = 256;
  const s = ballR / 150; // seam geometry was drawn for r = 150
  const seam = (dir) => {
    // A seam curves in from the top, bows toward the centre, and back out at the bottom
    const x0 = c + dir * 86 * s;
    const x1 = c + dir * 30 * s;
    const yTop = c - 120 * s;
    const yBot = c + 120 * s;
    return `M ${x0} ${yTop} C ${x1} ${c - 56 * s}, ${x1} ${c + 56 * s}, ${x0} ${yBot}`;
  };
  const bg = rounded
    ? `<rect width="512" height="512" rx="112" fill="${BLUE}"/>`
    : `<rect width="512" height="512" fill="${BLUE}"/>`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  ${bg}
  <defs><clipPath id="ball"><circle cx="${c}" cy="${c}" r="${ballR}"/></clipPath></defs>
  <circle cx="${c}" cy="${c + 6 * s}" r="${ballR}" fill="#000" opacity="0.18"/>
  <circle cx="${c}" cy="${c}" r="${ballR}" fill="#fff"/>
  <g clip-path="url(#ball)" fill="none" stroke="${RED}" stroke-linecap="round">
    <path d="${seam(-1)}" stroke-width="${10 * s}"/>
    <path d="${seam(1)}" stroke-width="${10 * s}"/>
    <path d="${seam(-1)}" stroke-width="${30 * s}" stroke-dasharray="${5 * s} ${17 * s}"/>
    <path d="${seam(1)}" stroke-width="${30 * s}" stroke-dasharray="${5 * s} ${17 * s}"/>
  </g>
</svg>
`;
}

const anySvg = iconSvg({ rounded: true, ballR: 150 });
// Maskable: launchers crop to a circle or squircle, so keep the ball within the central 80%
const maskSvg = iconSvg({ rounded: false, ballR: 136 });
// Apple: full-bleed square (iOS applies its own rounded mask), ball a touch larger
const appleSvg = iconSvg({ rounded: false, ballR: 160 });

const png = (svg, size) => sharp(Buffer.from(svg)).resize(size, size).png({ compressionLevel: 9 }).toBuffer();

/** Minimal .ico writer: an ICONDIR header followed by PNG-encoded images (supported since Vista). */
function ico(images) {
  const header = Buffer.alloc(6 + 16 * images.length);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  let offset = header.length;
  images.forEach(({ size, data }, i) => {
    const e = 6 + 16 * i;
    header.writeUInt8(size >= 256 ? 0 : size, e);
    header.writeUInt8(size >= 256 ? 0 : size, e + 1);
    header.writeUInt8(0, e + 2);
    header.writeUInt8(0, e + 3);
    header.writeUInt16LE(1, e + 4);
    header.writeUInt16LE(32, e + 6);
    header.writeUInt32LE(data.length, e + 8);
    header.writeUInt32LE(offset, e + 12);
    offset += data.length;
  });
  return Buffer.concat([header, ...images.map((i) => i.data)]);
}

mkdirSync("public/icons", { recursive: true });
writeFileSync("app/icon.svg", anySvg);
writeFileSync("app/apple-icon.png", await png(appleSvg, 180));
writeFileSync("public/icons/icon-192.png", await png(anySvg, 192));
writeFileSync("public/icons/icon-512.png", await png(anySvg, 512));
writeFileSync("public/icons/maskable-192.png", await png(maskSvg, 192));
writeFileSync("public/icons/maskable-512.png", await png(maskSvg, 512));
writeFileSync(
  "app/favicon.ico",
  ico(await Promise.all([16, 32, 48].map(async (size) => ({ size, data: await png(anySvg, size) }))))
);
console.log("Icons written.");
