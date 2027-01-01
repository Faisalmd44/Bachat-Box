#!/usr/bin/env node
/**
 * Prepares source images for `@capacitor/assets` (Custom Mode) from the brand files:
 *
 *   public/icon.png  square bag mark (preferred for the launcher icon)
 *   public/logo.png  full logo with wordmark (required; used for the splash,
 *                    and for the icon if icon.png is missing)
 *
 * Writes:
 *   assets/icon-only.png        1024×1024  legacy icon: mark padded on cream
 *   assets/icon-foreground.png  1024×1024  adaptive foreground: mark on cream
 *                                          (inset into the safe zone by the tool)
 *   assets/icon-background.png  1024×1024  adaptive background: solid cream
 *   assets/splash.png           2732×2732  logo centred on cream
 *
 * Exits non-zero with a clear message if public/logo.png is missing, so a
 * release never silently ships Capacitor's default icon.
 */
import { existsSync, mkdirSync } from 'node:fs';
import sharp from 'sharp';

const CREAM = '#FFFDF7';
const LOGO = 'public/logo.png';
const ICON = 'public/icon.png';
const OUT = 'assets';

const ICON_SIZE = 1024;
const SPLASH_SIZE = 2732;
/** Share of the canvas the mark may fill. */
const LEGACY_ICON_SCALE = 0.86;
// @capacitor/assets wraps the foreground in a 16.7% <inset>, so the layer is already
// shrunk into Android's safe zone; keep a small margin on top of that.
const ADAPTIVE_SAFE_SCALE = 0.84;
/** Logo width on the splash. Phones show roughly the middle 1540px of the 2732px canvas. */
const SPLASH_LOGO_WIDTH = 1200;

function fail(message) {
  console.error(`::error::${message}`);
  process.exit(1);
}

if (!existsSync(LOGO)) {
  fail(`${LOGO} is missing. Commit the BachatBox logo there so the APK gets the real launcher icon and splash.`);
}

const iconSource = existsSync(ICON) ? ICON : LOGO;
if (iconSource === LOGO) {
  console.warn(
    `::warning::${ICON} not found, using the full logo for the launcher icon. ` +
      'Add a square bag-only mark as public/icon.png for a readable icon.',
  );
}

/**
 * Multiplies an image with cream. The logo's pure-white background becomes exactly
 * #FFFDF7, so it blends into the cream canvas with no visible box; darker colours
 * shift by at most ~3%.
 */
async function tintToCream(buffer) {
  const { width, height } = await sharp(buffer).metadata();
  return sharp(buffer)
    .composite([{ input: { create: { width, height, channels: 4, background: CREAM } }, blend: 'multiply' }])
    .png()
    .toBuffer();
}

/** Source image resized to fit a box, flattened and tinted onto cream. */
async function fitted(source, box) {
  const resized = await sharp(source)
    .flatten({ background: CREAM })
    .resize({ width: box, height: box, fit: 'contain', background: CREAM })
    .png()
    .toBuffer();
  return tintToCream(resized);
}

/** Square cream canvas with `image` centred on it. */
async function onCanvas(size, image) {
  return sharp({ create: { width: size, height: size, channels: 4, background: CREAM } })
    .composite([{ input: image, gravity: 'center' }])
    .png();
}

mkdirSync(OUT, { recursive: true });

const iconMeta = await sharp(iconSource).metadata();
const logoMeta = await sharp(LOGO).metadata();
console.log(`Icon source: ${iconSource} (${iconMeta.width}×${iconMeta.height})`);
console.log(`Splash source: ${LOGO} (${logoMeta.width}×${logoMeta.height})`);

await (await onCanvas(ICON_SIZE, await fitted(iconSource, Math.round(ICON_SIZE * LEGACY_ICON_SCALE)))).toFile(
  `${OUT}/icon-only.png`,
);
await (await onCanvas(ICON_SIZE, await fitted(iconSource, Math.round(ICON_SIZE * ADAPTIVE_SAFE_SCALE)))).toFile(
  `${OUT}/icon-foreground.png`,
);
await sharp({ create: { width: ICON_SIZE, height: ICON_SIZE, channels: 4, background: CREAM } })
  .png()
  .toFile(`${OUT}/icon-background.png`);

const splashLogo = await tintToCream(
  await sharp(LOGO).flatten({ background: CREAM }).resize({ width: SPLASH_LOGO_WIDTH }).png().toBuffer(),
);
await (await onCanvas(SPLASH_SIZE, splashLogo)).toFile(`${OUT}/splash.png`);

console.log('Wrote assets/icon-only.png, icon-foreground.png, icon-background.png, splash.png');
