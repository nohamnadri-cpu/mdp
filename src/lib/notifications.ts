import Constants from 'expo-constants';
import * as Device from 'expo-device';
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';

Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export async function getExpoPushToken(): Promise<string> {
  if (!Device.isDevice) {
    throw new Error('Les notifications push nécessitent un téléphone physique.');
  }

  if (Platform.OS === 'android') {
    await Notifications.setNotificationChannelAsync('mot-du-jour', {
      name: 'Mot du jour',
      importance: Notifications.AndroidImportance.HIGH,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: '#7BE0BE',
    });
  }

  const current = await Notifications.getPermissionsAsync();
  let status = current.status;

  if (status !== 'granted') {
    const requested = await Notifications.requestPermissionsAsync();
    status = requested.status;
  }

  if (status !== 'granted') {
    throw new Error('Autorisation de notification refusée. Vous pourrez la réactiver dans les réglages du téléphone.');
  }

  const projectId = Constants.expoConfig?.extra?.eas?.projectId ?? Constants.easConfig?.projectId;
  if (!projectId) {
    throw new Error('Identifiant du projet Expo manquant.');
  }

  return (await Notifications.getExpoPushTokenAsync({ projectId })).data;
}
