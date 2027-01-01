import type { CapacitorConfig } from '@capacitor/cli';

// slate-950, the app's background colour.
const BACKGROUND = '#020617';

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
