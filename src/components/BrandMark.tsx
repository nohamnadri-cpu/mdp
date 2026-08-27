import { StyleSheet, Text, View } from 'react-native';

import { colors } from '../theme';

type Props = {
  compact?: boolean;
};

export function BrandMark({ compact = false }: Props) {
  return (
    <View style={[styles.mark, compact && styles.compact]} accessibilityElementsHidden>
      <Text style={[styles.shield, compact && styles.compactShield]}>✓</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  mark: {
    width: 72,
    height: 82,
    borderTopLeftRadius: 36,
    borderTopRightRadius: 36,
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
    backgroundColor: colors.mint,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 3,
    borderColor: colors.ink,
  },
  compact: {
    width: 40,
    height: 46,
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    borderBottomLeftRadius: 15,
    borderBottomRightRadius: 15,
    borderWidth: 2,
  },
  shield: {
    color: colors.ink,
    fontWeight: '900',
    fontSize: 36,
  },
  compactShield: {
    fontSize: 21,
  },
});
