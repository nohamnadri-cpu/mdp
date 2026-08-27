import { StyleSheet, Text, View } from 'react-native';

import { colors, radius, spacing } from '../theme';

type Props = {
  text: string;
  tone?: 'info' | 'warning' | 'danger';
};

export function Notice({ text, tone = 'info' }: Props) {
  return (
    <View style={[styles.base, styles[tone]]}>
      <Text style={styles.icon}>{tone === 'danger' ? '!' : tone === 'warning' ? '⚠' : 'i'}</Text>
      <Text style={styles.text}>{text}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  base: {
    borderRadius: radius.md,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
  },
  info: { backgroundColor: colors.mint },
  warning: { backgroundColor: '#FFF0D7' },
  danger: { backgroundColor: '#FCE4E4' },
  icon: {
    width: 24,
    height: 24,
    textAlign: 'center',
    color: colors.ink,
    fontWeight: '900',
    fontSize: 16,
  },
  text: {
    flex: 1,
    color: colors.ink,
    fontSize: 15,
    lineHeight: 22,
    fontWeight: '600',
  },
});
