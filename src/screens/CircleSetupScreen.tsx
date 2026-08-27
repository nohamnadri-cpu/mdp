import { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AppButton } from '../components/AppButton';
import { AppInput } from '../components/AppInput';
import { BrandMark } from '../components/BrandMark';
import { Notice } from '../components/Notice';
import { Screen } from '../components/Screen';
import { createCircle, joinCircle, updateFullName } from '../lib/api';
import { colors, radius, spacing } from '../theme';
import type { MemberRole } from '../types/app';

type Props = {
  initialName: string;
  onComplete: () => Promise<void>;
};

export function CircleSetupScreen({ initialName, onComplete }: Props) {
  const [mode, setMode] = useState<'create' | 'join'>('create');
  const [fullName, setFullName] = useState(initialName);
  const [circleName, setCircleName] = useState('Ma famille');
  const [inviteCode, setInviteCode] = useState('');
  const [role, setRole] = useState<MemberRole>('protected');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit() {
    if (fullName.trim().length < 2) {
      setError('Indiquez votre prénom ou votre nom.');
      return;
    }
    if (mode === 'create' && circleName.trim().length < 2) {
      setError('Donnez un nom à votre cercle.');
      return;
    }
    if (mode === 'join' && inviteCode.replace(/\s/g, '').length !== 8) {
      setError("Le code d'invitation contient 8 caractères.");
      return;
    }

    setLoading(true);
    setError(null);

    try {
      await updateFullName(fullName);
      if (mode === 'create') {
        await createCircle(circleName);
      } else {
        await joinCircle(inviteCode, role);
      }
      await onComplete();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Une erreur est survenue.');
    } finally {
      setLoading(false);
    }
  }

  return (
    <Screen contentStyle={styles.content}>
      <View style={styles.header}>
        <BrandMark compact />
        <View style={styles.heading}>
          <Text style={styles.step}>DERNIÈRE ÉTAPE</Text>
          <Text style={styles.title}>Créez votre cercle de confiance</Text>
          <Text style={styles.subtitle}>
            Les membres du cercle verront toujours exactement le même mot du jour.
          </Text>
        </View>
      </View>

      <View style={styles.segmented}>
        <AppButton
          variant={mode === 'create' ? 'primary' : 'ghost'}
          style={styles.segment}
          onPress={() => {
            setMode('create');
            setError(null);
          }}
        >
          Créer
        </AppButton>
        <AppButton
          variant={mode === 'join' ? 'primary' : 'ghost'}
          style={styles.segment}
          onPress={() => {
            setMode('join');
            setError(null);
          }}
        >
          Rejoindre
        </AppButton>
      </View>

      <View style={styles.form}>
        <AppInput
          label="Comment doit-on vous appeler ?"
          placeholder="Votre prénom"
          value={fullName}
          onChangeText={setFullName}
          autoCapitalize="words"
        />

        {mode === 'create' ? (
          <>
            <AppInput
              label="Nom du cercle"
              placeholder="Ma famille"
              value={circleName}
              onChangeText={setCircleName}
              autoCapitalize="sentences"
            />
            <Notice text="Vous pourrez inviter jusqu’à 3 proches après la création du cercle." />
          </>
        ) : (
          <>
            <AppInput
              label="Code d’invitation"
              placeholder="AB12CD34"
              value={inviteCode}
              onChangeText={(value) =>
                setInviteCode(value.replace(/[^a-zA-Z0-9]/g, '').toUpperCase().slice(0, 8))
              }
              autoCapitalize="characters"
              autoCorrect={false}
              maxLength={8}
              style={styles.inviteInput}
            />
            <Text style={styles.roleLabel}>Votre rôle dans le cercle</Text>
            <View style={styles.roles}>
              <AppButton
                variant={role === 'protected' ? 'primary' : 'secondary'}
                style={styles.role}
                onPress={() => setRole('protected')}
              >
                Je suis protégé(e)
              </AppButton>
              <AppButton
                variant={role === 'organizer' ? 'primary' : 'secondary'}
                style={styles.role}
                onPress={() => setRole('organizer')}
              >
                J’aide un proche
              </AppButton>
            </View>
          </>
        )}

        {error ? <Notice tone="danger" text={error} /> : null}
        <AppButton onPress={submit} loading={loading}>
          {mode === 'create' ? 'Créer mon cercle' : 'Rejoindre le cercle'}
        </AppButton>
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  content: { gap: spacing.xl, paddingTop: spacing.xl },
  header: { gap: spacing.lg },
  heading: { gap: spacing.sm },
  step: {
    color: colors.inkSoft,
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1.5,
  },
  title: {
    color: colors.ink,
    fontSize: 34,
    lineHeight: 39,
    fontWeight: '900',
    letterSpacing: -1,
  },
  subtitle: { color: colors.inkSoft, fontSize: 17, lineHeight: 25 },
  segmented: {
    flexDirection: 'row',
    backgroundColor: colors.white,
    padding: 4,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.line,
  },
  segment: { flex: 1, minHeight: 48, borderWidth: 0 },
  form: { gap: spacing.md },
  inviteInput: {
    fontSize: 25,
    fontWeight: '900',
    letterSpacing: 4,
    textAlign: 'center',
  },
  roleLabel: { color: colors.ink, fontSize: 15, fontWeight: '800' },
  roles: { gap: spacing.sm },
  role: { minHeight: 52 },
});
