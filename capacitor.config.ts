import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.bachatbox.app',
  appName: 'BachatBox',
  webDir: 'dist',
  backgroundColor: '#020617',
  plugins: {
    // Used once @capacitor/splash-screen is installed.
    SplashScreen: {
      launchShowDuration: 1500,
      backgroundColor: '#020617',
      showSpinner: false,
    },
  },
};

export default config;
