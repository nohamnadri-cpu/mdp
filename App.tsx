import { StatusBar } from 'expo-status-bar';
import { useCallback, useEffect, useState } from 'react';
import { ActivityIndicator, AppState, Platform, StyleSheet, Text, View } from 'react-native';

import { AppButton } from './src/components/AppButton';
import { BrandMark } from './src/components/BrandMark';
import { Notice } from './src/components/Notice';
import {
  deleteAccount,
  fetchSnapshot,
  leaveOrDeleteCircle,
  refreshInviteCode,
  removeCircleMember,
  savePushToken,
  updateNotificationSchedule,
  updateNotificationPreference,
} from './src/lib/api';
import { getExpoPushToken } from './src/lib/notifications';
import { isSupabaseConfigured, requireSupabase, supabase } from './src/lib/supabase';
import { AuthScreen } from './src/screens/AuthScreen';
import { CircleSetupScreen } from './src/screens/CircleSetupScreen';
import { MainScreen } from './src/screens/MainScreen';
import { colors, spacing } from './src/theme';
import type { AppSnapshot } from './src/types/app';

const demoSnapshot: AppSnapshot = {
  profile: {
    id: 'demo-noham',
    fullName: 'Noham',
    notificationsEnabled: true,
    notificationHour: 8,
    timezone: 'Europe/Paris',
  },
  membership: { role: 'organizer' },
  circle: {
    id: 'demo-circle',
    name: 'Famille Nadri',
    inviteCode: 'F7K2M9QP',
    inviteExpiresAt: '2026-09-03T08:00:00Z',
    ownerId: 'demo-noham',
  },
  members: [
    { id: 'demo-noham', fullName: 'Noham', role: 'organizer', joinedAt: '2026-08-27T08:00:00Z' },
    { id: 'demo-marie', fullName: 'Marie', role: 'protected', joinedAt: '2026-08-27T08:05:00Z' },
    { id: 'demo-luc', fullName: 'Luc', role: 'organizer', joinedAt: '2026-08-27T08:10:00Z' },
  ],
  today: { date: '2026-08-27', phrase: 'TULIPE BLEUE 27' },
};

export default function App() {
  const [booting, setBooting] = useState(isSupabaseConfigured);
  const [authenticated, setAuthenticated] = useState(false);
  const [snapshot, setSnapshot] = useState<AppSnapshot | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [fatalError, setFatalError] = useState<string | null>(null);
  const [demo, setDemo] = useState(demoSnapshot);

  const loadSnapshot = useCallback(async () => {
    if (!isSupabaseConfigured) return;

    setRefreshing(true);
    try {
      setSnapshot(await fetchSnapshot());
      setFatalError(null);
    } catch (caught) {
      setFatalError(caught instanceof Error ? caught.message : 'Impossible de charger l’application.');
    } finally {
      setRefreshing(false);
      setBooting(false);
    }
  }, []);

  useEffect(() => {
    const client = supabase;
    if (!client) return;

    void client.auth.getSession().then(({ data }) => {
      const hasSession = Boolean(data.session);
      setAuthenticated(hasSession);
      if (hasSession) {
        void loadSnapshot();
      } else {
        setBooting(false);
      }
    });

    const { data: authListener } = client.auth.onAuthStateChange((_event, session) => {
      const hasSession = Boolean(session);
      setAuthenticated(hasSession);
      if (!hasSession) setSnapshot(null);
    });

    const appStateSubscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') {
        client.auth.startAutoRefresh();
      } else {
        client.auth.stopAutoRefresh();
      }
    });

    return () => {
      authListener.subscription.unsubscribe();
      appStateSubscription.remove();
    };
  }, [loadSnapshot]);

  async function signOut() {
    await requireSupabase().auth.signOut();
    setAuthenticated(false);
    setSnapshot(null);
  }

  async function changeNotifications(enabled: boolean) {
    if (!isSupabaseConfigured) {
      setDemo((current) => ({
        ...current,
        profile: { ...current.profile, notificationsEnabled: enabled },
      }));
      return;
    }

    if (enabled) {
      const token = await getExpoPushToken();
      await savePushToken(token, Platform.OS);
      const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Paris';
      await updateNotificationSchedule(snapshot?.profile.notificationHour ?? 8, timezone);
    }

    await updateNotificationPreference(enabled);
    await loadSnapshot();
  }

  async function rotateInvite() {
    if (!isSupabaseConfigured) return;
    await refreshInviteCode();
    await loadSnapshot();
  }

  async function changeNotificationHour(hour: number) {
    if (!isSupabaseConfigured) {
      setDemo((current) => ({
        ...current,
        profile: { ...current.profile, notificationHour: hour },
      }));
      return;
    }

    const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Paris';
    await updateNotificationSchedule(hour, timezone);
    await loadSnapshot();
  }

  async function removeMember(userId: string) {
    if (!isSupabaseConfigured) return;
    await removeCircleMember(userId);
    await loadSnapshot();
  }

  async function leaveCircle() {
    if (!isSupabaseConfigured) return;
    await leaveOrDeleteCircle();
    await loadSnapshot();
  }

  async function eraseAccount() {
    if (!isSupabaseConfigured) return;
    await deleteAccount();
    setAuthenticated(false);
    setSnapshot(null);
  }

  if (!isSupabaseConfigured) {
    return (
      <>
        <StatusBar style="dark" />
        <MainScreen
          snapshot={demo}
          demo
          onRefresh={async () => undefined}
          onSignOut={async () => undefined}
          onNotificationChange={changeNotifications}
          onNotificationHourChange={changeNotificationHour}
          onRefreshInvite={async () => undefined}
          onRemoveMember={async () => undefined}
          onLeaveCircle={async () => undefined}
          onDeleteAccount={async () => undefined}
        />
      </>
    );
  }

  if (booting) {
    return (
      <View style={styles.center}>
        <StatusBar style="dark" />
        <BrandMark />
        <ActivityIndicator size="large" color={colors.ink} />
        <Text style={styles.loading}>Chargement de votre cercle…</Text>
      </View>
    );
  }

  if (!authenticated) {
    return (
      <>
        <StatusBar style="dark" />
        <AuthScreen
          onAuthenticated={() => {
            setAuthenticated(true);
            void loadSnapshot();
          }}
        />
      </>
    );
  }

  if (fatalError && !snapshot) {
    return (
      <View style={styles.errorScreen}>
        <StatusBar style="dark" />
        <BrandMark />
        <Text style={styles.errorTitle}>Impossible de démarrer</Text>
        <Notice tone="danger" text={fatalError} />
        <AppButton onPress={loadSnapshot} loading={refreshing}>
          Réessayer
        </AppButton>
        <AppButton variant="ghost" onPress={signOut}>
          Me déconnecter
        </AppButton>
      </View>
    );
  }

  if (!snapshot) {
    return (
      <View style={styles.center}>
        <ActivityIndicator size="large" color={colors.ink} />
      </View>
    );
  }

  if (!snapshot.circle) {
    return (
      <>
        <StatusBar style="dark" />
        <CircleSetupScreen initialName={snapshot.profile.fullName} onComplete={loadSnapshot} />
      </>
    );
  }

  return (
    <>
      <StatusBar style="dark" />
      <MainScreen
        snapshot={snapshot}
        refreshing={refreshing}
        onRefresh={loadSnapshot}
        onSignOut={signOut}
        onNotificationChange={changeNotifications}
        onNotificationHourChange={changeNotificationHour}
        onRefreshInvite={rotateInvite}
        onRemoveMember={removeMember}
        onLeaveCircle={leaveCircle}
        onDeleteAccount={eraseAccount}
      />
    </>
  );
}

const styles = StyleSheet.create({
  center: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.lg,
    padding: spacing.lg,
    backgroundColor: colors.cream,
  },
  loading: { color: colors.inkSoft, fontSize: 16, fontWeight: '700' },
  errorScreen: {
    flex: 1,
    justifyContent: 'center',
    gap: spacing.lg,
    padding: spacing.lg,
    backgroundColor: colors.cream,
  },
  errorTitle: { color: colors.ink, fontSize: 30, fontWeight: '900' },
});
