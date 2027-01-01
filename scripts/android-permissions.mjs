#!/usr/bin/env node
/**
 * Adds the Android permissions BachatBox needs to the generated
 * android/app/src/main/AndroidManifest.xml. Safe to run repeatedly.
 *
 *   INTERNET                Supabase API + deal images
 *   CAMERA                  "Take photo" on Post Deal (<input capture="environment">)
 *   ACCESS_COARSE_LOCATION  store setup + distance to deals
 *   ACCESS_FINE_LOCATION    precise store location in store setup
 *
 * Camera and GPS hardware are declared optional so the app still installs on
 * devices without them (e.g. some tablets).
 *
 * Usage: npx cap add android && node scripts/android-permissions.mjs
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const MANIFEST_PATH = 'android/app/src/main/AndroidManifest.xml';

const PERMISSIONS = [
  'android.permission.INTERNET',
  'android.permission.CAMERA',
  'android.permission.ACCESS_COARSE_LOCATION',
  'android.permission.ACCESS_FINE_LOCATION',
];

const OPTIONAL_FEATURES = ['android.hardware.camera', 'android.hardware.location.gps'];

if (!existsSync(MANIFEST_PATH)) {
  console.error(`${MANIFEST_PATH} not found. Run "npx cap add android" first.`);
  process.exit(1);
}

const manifest = readFileSync(MANIFEST_PATH, 'utf8');
const hasName = (name) => manifest.includes(`android:name="${name}"`);

const additions = [
  ...PERMISSIONS.filter((name) => !hasName(name)).map((name) => `    <uses-permission android:name="${name}" />`),
  ...OPTIONAL_FEATURES.filter((name) => !hasName(name)).map(
    (name) => `    <uses-feature android:name="${name}" android:required="false" />`,
  ),
];

if (additions.length === 0) {
  console.log('AndroidManifest.xml already has all BachatBox permissions.');
  process.exit(0);
}

const closingTag = /<\/manifest>\s*$/;
if (!closingTag.test(manifest)) {
  console.error('Could not find the closing </manifest> tag. Add the permissions by hand (see docs/ANDROID.md).');
  process.exit(1);
}

writeFileSync(MANIFEST_PATH, manifest.replace(closingTag, `${additions.join('\n')}\n</manifest>\n`));
console.log(`Added to AndroidManifest.xml:\n${additions.join('\n')}`);
