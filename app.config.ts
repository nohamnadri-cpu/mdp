import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'Le Mot du Jour',
  slug: 'le-mot-du-jour',
  version: '0.1.0',
  orientation: 'portrait',
  userInterfaceStyle: 'light',
  scheme: 'lemotdujour',
  ios: {
    supportsTablet: true,
    bundleIdentifier: 'fr.lemotdujour.app',
    infoPlist: {
      UIBackgroundModes: ['remote-notification'],
    },
  },
  android: {
    package: 'fr.lemotdujour.app',
    adaptiveIcon: {
      backgroundColor: '#102A2A',
    },
  },
  plugins: [
    [
      'expo-notifications',
      {
        color: '#CFF7E8',
        defaultChannel: 'mot-du-jour',
      },
    ],
  ],
  extra: {
    eas: {
      projectId: process.env.EXPO_PUBLIC_EAS_PROJECT_ID ?? '',
    },
  },
};

export default config;
