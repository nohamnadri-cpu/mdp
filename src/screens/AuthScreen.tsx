import { useState } from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';

import { AppButton } from '../components/AppButton';
import { AppInput } from '../components/AppInput';
import { BrandMark } from '../components/BrandMark';
import { Notice } from '../components/Notice';
import { Screen } from '../components/Screen';
import { requireSupabase } from '../lib/supabase';
import { colors, spacing } from '../theme';

type Props = {
  onAuthenticated: () => void;
};

export function AuthScreen({ onAuthenticated }: Props) {
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function sendCode() {
    const normalizedEmail = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
      setError('Entre une adresse e-mail valide.');
      return;
    }

    setLoading(true);
    setError(null);
    const { error: authError } = await requireSupabase().auth.signInWithOtp({
      email: normalizedEmail,
    });
    setLoading(false);

    if (authError) {
      setError(authError.message);
      return;
    }

    setStep('code');
  }

  async function verifyCode() {
    if (code.trim().length !== 6) {
      setError('Le code doit contenir 6 chiffres.');
      return;
    }

    setLoading(true);
    setError(null);
    const { error: authError } = await requireSupabase().auth.verifyOtp({
      email: email.trim().toLowerCase(),
      token: code.trim(),
      type: 'email',
    });
    setLoading(false);

    if (authError) {
      setError('Ce code est invalide ou a expiré.');
      return;
    }

    onAuthenticated();
  }

  return (
    <KeyboardAvoidingView
      style={styles.flex}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <Screen contentStyle={styles.content}>
        <View style={styles.hero}>
          <BrandMark />
          <View style={styles.heading}>
            <Text style={styles.eyebrow}>PROTÉGEZ VOS PROCHES</Text>
            <Text style={styles.title}>Le Mot du Jour</Text>
            <Text style={styles.subtitle}>
              Un réflexe simple pour déjouer les appels frauduleux.
            </Text>
          </View>
        </View>

        <View style={styles.form}>
          {step === 'email' ? (
            <>
              <AppInput
                label="Votre adresse e-mail"
                placeholder="vous@exemple.fr"
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                returnKeyType="send"
                onSubmitEditing={sendCode}
              />
              <AppButton onPress={sendCode} loading={loading}>
                Recevoir mon code
              </AppButton>
            </>
          ) : (
            <>
              <View style={styles.codeIntro}>
                <Text style={styles.formTitle}>Consultez vos e-mails</Text>
                <Text style={styles.formCopy}>
                  Nous avons envoyé un code à 6 chiffres à {email.trim().toLowerCase()}.
                </Text>
              </View>
              <AppInput
                label="Code de connexion"
                placeholder="000000"
                value={code}
                onChangeText={(value) => setCode(value.replace(/\D/g, '').slice(0, 6))}
                keyboardType="number-pad"
                textContentType="oneTimeCode"
                autoComplete="one-time-code"
                maxLength={6}
                returnKeyType="done"
                onSubmitEditing={verifyCode}
                style={styles.codeInput}
              />
              <AppButton onPress={verifyCode} loading={loading}>
                Me connecter
              </AppButton>
              <AppButton
                variant="ghost"
                onPress={() => {
                  setStep('email');
                  setCode('');
                  setError(null);
                }}
              >
                Modifier l’adresse e-mail
              </AppButton>
            </>
          )}

          {error ? <Notice tone="danger" text={error} /> : null}
        </View>

        <Text style={styles.legal}>
          En continuant, vous acceptez les conditions d’utilisation et la politique de confidentialité.
        </Text>
      </Screen>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  content: {
    justifyContent: 'space-between',
    gap: spacing.xl,
    paddingTop: spacing.xxl,
  },
  hero: {
    gap: spacing.xl,
    alignItems: 'flex-start',
  },
  heading: { gap: spacing.sm },
  eyebrow: {
    color: colors.inkSoft,
    fontSize: 13,
    fontWeight: '900',
    letterSpacing: 1.6,
  },
  title: {
    color: colors.ink,
    fontSize: 42,
    lineHeight: 46,
    fontWeight: '900',
    letterSpacing: -1.5,
  },
  subtitle: {
    color: colors.inkSoft,
    fontSize: 19,
    lineHeight: 28,
    maxWidth: 360,
  },
  form: { gap: spacing.md },
  codeIntro: { gap: spacing.xs },
  formTitle: {
    color: colors.ink,
    fontSize: 22,
    fontWeight: '900',
  },
  formCopy: {
    color: colors.inkSoft,
    fontSize: 16,
    lineHeight: 23,
  },
  codeInput: {
    fontSize: 28,
    fontWeight: '900',
    letterSpacing: 8,
    textAlign: 'center',
  },
  legal: {
    color: colors.muted,
    textAlign: 'center',
    fontSize: 12,
    lineHeight: 18,
  },
});
