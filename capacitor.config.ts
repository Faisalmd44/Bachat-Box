import type { CapacitorConfig } from '@capacitor/cli';

// Warm cream, the app and splash background (matches the light splash screen).
const BACKGROUND = '#FFFDF7';

const config: CapacitorConfig = {
  appId: 'com.bachatbox.app',
  appName: 'BachatBox',
  webDir: 'dist',
  backgroundColor: BACKGROUND,
  android: {
    backgroundColor: BACKGROUND,
  },
  plugins: {
    // @capacitor/splash-screen
    SplashScreen: {
      launchShowDuration: 1500,
      launchAutoHide: true,
      backgroundColor: BACKGROUND,
      showSpinner: false,
    },
  },
};

export default config;
