import { useMemo, useState } from 'react';
import { Pressable, Share, StyleSheet, Switch, Text, View } from 'react-native';

import { AppButton } from '../components/AppButton';
import { BrandMark } from '../components/BrandMark';
import { Notice } from '../components/Notice';
import { Screen } from '../components/Screen';
import { colors, radius, spacing } from '../theme';
import type { AppSnapshot, MainTab } from '../types/app';

type Props = {
  snapshot: AppSnapshot;
  demo?: boolean;
  refreshing?: boolean;
  onRefresh: () => Promise<void>;
  onSignOut: () => Promise<void>;
  onNotificationChange: (enabled: boolean) => Promise<void>;
  onRefreshInvite: () => Promise<void>;
};

const tabs: Array<{ id: MainTab; label: string; icon: string }> = [
  { id: 'today', label: "Aujourd’hui", icon: '●' },
  { id: 'circle', label: 'Mes proches', icon: '♥' },
  { id: 'settings', label: 'Réglages', icon: '⚙' },
];

export function MainScreen({
  snapshot,
  demo = false,
  refreshing = false,
  onRefresh,
  onSignOut,
  onNotificationChange,
  onRefreshInvite,
}: Props) {
  const [tab, setTab] = useState<MainTab>('today');
  const [suspectCall, setSuspectCall] = useState(false);
  const [working, setWorking] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const formattedDate = useMemo(
    () =>
      new Intl.DateTimeFormat('fr-FR', {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
      }).format(new Date()),
    [],
  );

  async function toggleNotifications(enabled: boolean) {
    setWorking(true);
    setMessage(null);
    try {
      await onNotificationChange(enabled);
      setMessage(enabled ? 'Notifications activées.' : 'Notifications désactivées.');
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : 'Impossible de modifier ce réglage.');
    } finally {
      setWorking(false);
    }
  }

  async function shareInvitation() {
    if (!snapshot.circle) return;
    await Share.share({
      message: `Rejoins mon cercle sur Le Mot du Jour avec le code ${snapshot.circle.inviteCode}. Ce code est réservé à nos proches.`,
    });
  }

  async function rotateInvitation() {
    setWorking(true);
    setMessage(null);
    try {
      await onRefreshInvite();
      setMessage("Un nouveau code d'invitation a été créé.");
    } catch (caught) {
      setMessage(caught instanceof Error ? caught.message : 'Impossible de renouveler le code.');
    } finally {
      setWorking(false);
    }
  }

  return (
    <View style={styles.root}>
      {tab === 'today' ? (
        <TodayTab
          snapshot={snapshot}
          formattedDate={formattedDate}
          suspectCall={suspectCall}
          setSuspectCall={setSuspectCall}
          refreshing={refreshing}
          onRefresh={onRefresh}
          demo={demo}
        />
      ) : null}

      {tab === 'circle' ? (
        <CircleTab
          snapshot={snapshot}
          demo={demo}
          working={working}
          message={message}
          onShare={shareInvitation}
          onRefreshInvite={rotateInvitation}
        />
      ) : null}

      {tab === 'settings' ? (
        <SettingsTab
          snapshot={snapshot}
          demo={demo}
          working={working}
          message={message}
          onNotificationChange={toggleNotifications}
          onSignOut={onSignOut}
        />
      ) : null}

      <View style={styles.nav} accessibilityRole="tablist">
        {tabs.map((item) => {
          const active = tab === item.id;
          return (
            <Pressable
              key={item.id}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => {
                setTab(item.id);
                setMessage(null);
              }}
              style={styles.navItem}
            >
              <Text style={[styles.navIcon, active && styles.navActive]}>{item.icon}</Text>
              <Text style={[styles.navLabel, active && styles.navActive]}>{item.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

type TodayProps = {
  snapshot: AppSnapshot;
  formattedDate: string;
  suspectCall: boolean;
  setSuspectCall: (value: boolean) => void;
  refreshing: boolean;
  onRefresh: () => Promise<void>;
  demo: boolean;
};

function TodayTab({
  snapshot,
  formattedDate,
  suspectCall,
  setSuspectCall,
  refreshing,
  onRefresh,
  demo,
}: TodayProps) {
  return (
    <Screen contentStyle={styles.screenWithNav}>
      <View style={styles.topbar}>
        <BrandMark compact />
        <View style={styles.topbarText}>
          <Text style={styles.hello}>Bonjour {snapshot.profile.fullName.split(' ')[0]}</Text>
          <Text style={styles.date}>{formattedDate}</Text>
        </View>
        <View style={styles.safeDot}>
          <Text style={styles.safeDotText}>✓</Text>
        </View>
      </View>

      {demo ? (
        <Notice text="Aperçu de l’app — le backend sécurisé sera connecté à l’étape suivante." />
      ) : null}

      <View style={styles.passwordCard}>
        <Text style={styles.passwordLabel}>LE MOT DU JOUR</Text>
        <Text selectable accessibilityLabel={`Le mot du jour est ${snapshot.today?.phrase ?? ''}`} style={styles.password}>
          {snapshot.today?.phrase ?? 'INDISPONIBLE'}
        </Text>
        <View style={styles.validRow}>
          <Text style={styles.validIcon}>✓</Text>
          <Text style={styles.validText}>Valable aujourd’hui seulement</Text>
        </View>
        {!demo ? (
          <AppButton variant="ghost" onPress={onRefresh} loading={refreshing} style={styles.refreshButton}>
            Actualiser
          </AppButton>
        ) : null}
      </View>

      <View style={styles.ruleCard}>
        <Text style={styles.ruleEyebrow}>LE BON RÉFLEXE</Text>
        <Text style={styles.ruleTitle}>Quelqu’un vous appelle en urgence ?</Text>
        <Text style={styles.ruleText}>
          Demandez-lui le mot du jour. S’il ne le connaît pas exactement, raccrochez.
        </Text>
        <AppButton
          variant={suspectCall ? 'secondary' : 'primary'}
          onPress={() => setSuspectCall(!suspectCall)}
        >
          {suspectCall ? 'Fermer les consignes' : 'Je reçois un appel suspect'}
        </AppButton>
      </View>

      {suspectCall ? (
        <View style={styles.alertCard}>
          <Text style={styles.alertTitle}>Raccrochez maintenant.</Text>
          <Text style={styles.alertStep}>1. Ne donnez ni code, ni carte, ni information personnelle.</Text>
          <Text style={styles.alertStep}>2. Appelez votre proche avec le numéro déjà enregistré dans votre téléphone.</Text>
          <Text style={styles.alertStep}>3. Pour une banque, utilisez uniquement le numéro officiel au dos de votre carte.</Text>
          <Text style={styles.alertFoot}>Une vraie banque ne vous demandera jamais le mot du jour.</Text>
        </View>
      ) : null}

      <Text style={styles.nextWord}>Un nouveau mot sera disponible demain matin.</Text>
    </Screen>
  );
}

type CircleProps = {
  snapshot: AppSnapshot;
  demo: boolean;
  working: boolean;
  message: string | null;
  onShare: () => Promise<void>;
  onRefreshInvite: () => Promise<void>;
};

function CircleTab({ snapshot, demo, working, message, onShare, onRefreshInvite }: CircleProps) {
  const canManage = snapshot.circle?.ownerId === snapshot.profile.id;

  return (
    <Screen contentStyle={styles.screenWithNav}>
      <View style={styles.pageHeader}>
        <Text style={styles.pageEyebrow}>CERCLE DE CONFIANCE</Text>
        <Text style={styles.pageTitle}>{snapshot.circle?.name}</Text>
        <Text style={styles.pageSubtitle}>
          {snapshot.members.length} membre{snapshot.members.length > 1 ? 's' : ''} sur 4
        </Text>
      </View>

      <View style={styles.membersCard}>
        {snapshot.members.map((member, index) => (
          <View
            key={member.id}
            style={[styles.member, index < snapshot.members.length - 1 && styles.memberBorder]}
          >
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{member.fullName.slice(0, 1).toUpperCase()}</Text>
            </View>
            <View style={styles.memberText}>
              <Text style={styles.memberName}>
                {member.fullName}
                {member.id === snapshot.profile.id ? ' (vous)' : ''}
              </Text>
              <Text style={styles.memberRole}>
                {member.role === 'organizer' ? 'Proche aidant' : 'Personne protégée'}
              </Text>
            </View>
            <Text style={styles.memberStatus}>✓</Text>
          </View>
        ))}
      </View>

      {snapshot.members.length < 4 ? (
        <View style={styles.inviteCard}>
          <Text style={styles.inviteLabel}>CODE D’INVITATION</Text>
          <Text selectable style={styles.inviteCode}>{snapshot.circle?.inviteCode}</Text>
          <Text style={styles.inviteHelp}>
            Partagez ce code uniquement avec un proche de confiance. Il expire automatiquement.
          </Text>
          <AppButton onPress={onShare}>Inviter un proche</AppButton>
          {canManage && !demo ? (
            <AppButton variant="ghost" onPress={onRefreshInvite} loading={working}>
              Générer un nouveau code
            </AppButton>
          ) : null}
        </View>
      ) : (
        <Notice text="Votre cercle a atteint la limite de 4 membres." />
      )}

      {message ? <Notice text={message} /> : null}
    </Screen>
  );
}

type SettingsProps = {
  snapshot: AppSnapshot;
  demo: boolean;
  working: boolean;
  message: string | null;
  onNotificationChange: (enabled: boolean) => Promise<void>;
  onSignOut: () => Promise<void>;
};

function SettingsTab({
  snapshot,
  demo,
  working,
  message,
  onNotificationChange,
  onSignOut,
}: SettingsProps) {
  return (
    <Screen contentStyle={styles.screenWithNav}>
      <View style={styles.pageHeader}>
        <Text style={styles.pageEyebrow}>VOTRE COMPTE</Text>
        <Text style={styles.pageTitle}>Réglages</Text>
      </View>

      <View style={styles.settingsCard}>
        <View style={styles.settingRow}>
          <View style={styles.settingText}>
            <Text style={styles.settingTitle}>Notification quotidienne</Text>
            <Text style={styles.settingCopy}>Chaque matin à {snapshot.profile.notificationHour} h</Text>
          </View>
          <Switch
            accessibilityLabel="Notification quotidienne"
            value={snapshot.profile.notificationsEnabled}
            disabled={working || demo}
            onValueChange={onNotificationChange}
            trackColor={{ false: colors.line, true: colors.mintStrong }}
            thumbColor={colors.white}
          />
        </View>
        <View style={[styles.settingRow, styles.settingBorder]}>
          <View style={styles.settingText}>
            <Text style={styles.settingTitle}>Votre rôle</Text>
            <Text style={styles.settingCopy}>
              {snapshot.membership?.role === 'organizer' ? 'Proche aidant' : 'Personne protégée'}
            </Text>
          </View>
        </View>
      </View>

      {message ? <Notice text={message} /> : null}

      <View style={styles.educationCard}>
        <Text style={styles.educationTitle}>À retenir</Text>
        <Text style={styles.educationText}>• Le mot change chaque jour.</Text>
        <Text style={styles.educationText}>• Ne le donnez jamais à un appelant.</Text>
        <Text style={styles.educationText}>• L’app complète vos réflexes, elle ne remplace pas la vigilance.</Text>
      </View>

      {!demo ? (
        <AppButton variant="danger" onPress={onSignOut}>
          Me déconnecter
        </AppButton>
      ) : null}

      <Text style={styles.version}>Le Mot du Jour · Version 0.1.0</Text>
    </Screen>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.cream },
  screenWithNav: { gap: spacing.lg, paddingBottom: 116 },
  topbar: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  topbarText: { flex: 1 },
  hello: { color: colors.ink, fontSize: 20, fontWeight: '900' },
  date: { color: colors.muted, fontSize: 14, marginTop: 2, textTransform: 'capitalize' },
  safeDot: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  safeDotText: { color: colors.ink, fontSize: 18, fontWeight: '900' },
  passwordCard: {
    backgroundColor: colors.ink,
    borderRadius: radius.lg,
    padding: spacing.xl,
    alignItems: 'center',
    gap: spacing.md,
  },
  passwordLabel: { color: colors.mint, fontSize: 13, fontWeight: '900', letterSpacing: 2 },
  password: {
    color: colors.white,
    fontSize: 37,
    lineHeight: 44,
    fontWeight: '900',
    textAlign: 'center',
    letterSpacing: 0.4,
  },
  validRow: { flexDirection: 'row', alignItems: 'center', gap: spacing.xs },
  validIcon: { color: colors.mintStrong, fontSize: 17, fontWeight: '900' },
  validText: { color: colors.mint, fontSize: 14, fontWeight: '700' },
  refreshButton: { minHeight: 38, marginBottom: -10 },
  ruleCard: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  ruleEyebrow: { color: colors.inkSoft, fontSize: 12, fontWeight: '900', letterSpacing: 1.5 },
  ruleTitle: { color: colors.ink, fontSize: 24, lineHeight: 29, fontWeight: '900' },
  ruleText: { color: colors.inkSoft, fontSize: 17, lineHeight: 25 },
  alertCard: {
    backgroundColor: '#FCE4E4',
    borderWidth: 2,
    borderColor: '#EDB4B4',
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  alertTitle: { color: colors.red, fontSize: 25, fontWeight: '900' },
  alertStep: { color: colors.ink, fontSize: 17, lineHeight: 25, fontWeight: '700' },
  alertFoot: { color: colors.red, fontSize: 14, lineHeight: 21, fontWeight: '800', marginTop: spacing.xs },
  nextWord: { color: colors.muted, fontSize: 13, textAlign: 'center' },
  pageHeader: { gap: spacing.xs, marginTop: spacing.md },
  pageEyebrow: { color: colors.inkSoft, fontSize: 12, fontWeight: '900', letterSpacing: 1.6 },
  pageTitle: { color: colors.ink, fontSize: 36, lineHeight: 41, fontWeight: '900', letterSpacing: -1 },
  pageSubtitle: { color: colors.muted, fontSize: 16 },
  membersCard: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: spacing.md,
  },
  member: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingVertical: spacing.md },
  memberBorder: { borderBottomWidth: 1, borderBottomColor: colors.line },
  avatar: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: { color: colors.ink, fontSize: 20, fontWeight: '900' },
  memberText: { flex: 1, gap: 2 },
  memberName: { color: colors.ink, fontSize: 17, fontWeight: '800' },
  memberRole: { color: colors.muted, fontSize: 14 },
  memberStatus: { color: colors.ink, fontSize: 18, fontWeight: '900' },
  inviteCard: {
    backgroundColor: colors.mint,
    borderRadius: radius.lg,
    padding: spacing.lg,
    gap: spacing.md,
  },
  inviteLabel: { color: colors.inkSoft, fontSize: 12, fontWeight: '900', letterSpacing: 1.5 },
  inviteCode: { color: colors.ink, fontSize: 33, fontWeight: '900', letterSpacing: 5, textAlign: 'center' },
  inviteHelp: { color: colors.inkSoft, fontSize: 14, lineHeight: 21 },
  settingsCard: {
    backgroundColor: colors.white,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.line,
    paddingHorizontal: spacing.md,
  },
  settingRow: { minHeight: 84, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  settingBorder: { borderTopWidth: 1, borderTopColor: colors.line },
  settingText: { flex: 1, gap: 3 },
  settingTitle: { color: colors.ink, fontSize: 17, fontWeight: '800' },
  settingCopy: { color: colors.muted, fontSize: 14 },
  educationCard: { backgroundColor: '#FFF0D7', borderRadius: radius.lg, padding: spacing.lg, gap: spacing.sm },
  educationTitle: { color: colors.ink, fontSize: 20, fontWeight: '900' },
  educationText: { color: colors.inkSoft, fontSize: 15, lineHeight: 22 },
  version: { color: colors.muted, textAlign: 'center', fontSize: 12 },
  nav: {
    position: 'absolute',
    left: 12,
    right: 12,
    bottom: 12,
    minHeight: 76,
    paddingHorizontal: spacing.xs,
    paddingVertical: spacing.sm,
    borderRadius: radius.lg,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.line,
    flexDirection: 'row',
    shadowColor: colors.ink,
    shadowOpacity: 0.1,
    shadowRadius: 18,
    shadowOffset: { width: 0, height: 8 },
    elevation: 6,
  },
  navItem: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 4 },
  navIcon: { color: colors.muted, fontSize: 18 },
  navLabel: { color: colors.muted, fontSize: 12, fontWeight: '800' },
  navActive: { color: colors.ink },
});
