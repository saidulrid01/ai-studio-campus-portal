import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.afmc.campusapp',
  appName: 'AFMC',
  webDir: 'out',
  android: {
    allowMixedContent: true,
  },
};

export default config;
