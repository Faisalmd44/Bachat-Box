# Android (Capacitor)

BachatBox ships to Android as a Capacitor app (`com.bachatbox.app`). The `android/`
project is generated, not committed: CI creates it on every build.

## Download a test APK from GitHub Actions

1. One-time setup: in GitHub go to **Settings → Secrets and variables → Actions** and add
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
2. The **Build Android APK** workflow runs on every push to `main`, on every PR into `main`,
   and manually from **Actions → Build Android APK → Run workflow**.
3. Open the finished run and download the **BachatBox-debug-apk** artifact (kept for 14 days).
   Unzip it to get `app-debug.apk`, copy it to a phone and install it
   (allow "Install unknown apps" for your file manager or browser).

The debug APK is signed with a throwaway debug key. It is for testing only;
Play Store releases need a signed release build (a later step).

## Permissions

`scripts/android-permissions.mjs` adds these to `android/app/src/main/AndroidManifest.xml`
after `cap add android`. It is idempotent, so running it again changes nothing.

| Permission | Used by |
|---|---|
| `INTERNET` | Supabase API and deal images (already in Capacitor's template) |
| `CAMERA` | "Take photo" on Post Deal |
| `ACCESS_COARSE_LOCATION` | Distances on Live Deals |
| `ACCESS_FINE_LOCATION` | Precise store location in Store Setup |

Camera and GPS hardware are declared with `android:required="false"` so the app still
installs on devices without them. Android asks the user for camera and location
permission the first time each feature is used.

## Build locally

Requirements: Node 20.19+, **JDK 21** (Capacitor 7 requires it; Android Studio Ladybug or
newer bundles it) and the Android SDK.

```bash
npm install
cp .env.example .env            # fill in Supabase values
npm run build
npx cap add android             # first time only
npm run android:permissions
npx cap sync android
cd android && ./gradlew assembleDebug
# → android/app/build/outputs/apk/debug/app-debug.apk
```

Or open the project in Android Studio with `npx cap open android`.

After changing web code, run `npm run cap:sync` and rebuild.

## App icon and splash screen

`capacitor.config.ts` sets the app and splash background to `#FFFDF7` (warm cream).

CI generates the launcher icon and splash images with `@capacitor/assets` (Easy Mode):
it copies a source image to `assets/icon.png` and runs

```bash
npx @capacitor/assets generate --android --iconBackgroundColor '#FFFDF7' --splashBackgroundColor '#FFFDF7' --logoSplashScale 0.4
```

Source image, in order of preference:

1. `public/icon.png`: a square image of just the bag mark, at least 1024×1024. Best for the
   launcher icon, because Android crops icons to a circle or rounded square.
2. `public/logo.png`: the full logo with wordmark. Works, but text will be small on the home screen.

If neither file is committed, the build keeps Capacitor's default icon and splash.
