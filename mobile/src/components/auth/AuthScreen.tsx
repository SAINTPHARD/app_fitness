import type { PropsWithChildren, ReactNode } from 'react';
import { ActivityIndicator, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import type { TextInputProps } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useTheme } from '../../contexts/ThemeContext';
import { radii, spacing, touchTarget, typography } from '../../theme/tokens';
import { KeyboardAwareContainer } from '../KeyboardAwareContainer';

type AuthScreenProps = PropsWithChildren<{
  readonly title: string;
  readonly description?: string;
}>;

export function AuthScreen({ title, description, children }: AuthScreenProps) {
  const { palette } = useTheme();

  return (
    <SafeAreaView style={[styles.safeArea, { backgroundColor: palette.background }]}>
      <KeyboardAwareContainer>
        <ScrollView contentContainerStyle={styles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={styles.content}>
            <View style={styles.brand}>
              <View
                style={[styles.mark, { backgroundColor: palette.primary }]}
                accessible={false}
                accessibilityElementsHidden
                importantForAccessibility="no-hide-descendants"
              >
                <Text style={[styles.markText, { color: palette.primaryContent }]}>SF</Text>
              </View>
              <Text style={[styles.brandName, { color: palette.textPrimary }]}>System Fitness</Text>
            </View>
            <View style={[styles.panel, { backgroundColor: palette.surface, borderColor: palette.border }]}>
              <View style={styles.heading}>
                <Text accessibilityRole="header" style={[styles.title, { color: palette.textPrimary }]}>{title}</Text>
                {description ? <AuthMessage>{description}</AuthMessage> : null}
              </View>
              {children}
            </View>
          </View>
        </ScrollView>
      </KeyboardAwareContainer>
    </SafeAreaView>
  );
}

type AuthFieldProps = TextInputProps & { readonly label: string };

export function AuthField({ label, editable, ...inputProps }: AuthFieldProps) {
  const { palette } = useTheme();

  return (
    <View style={styles.field}>
      <Text style={[styles.fieldLabel, { color: palette.textPrimary }]}>{label}</Text>
      <TextInput
        {...inputProps}
        accessibilityLabel={label}
        editable={editable}
        selectionColor={palette.primaryPressed}
        style={[styles.input, {
          backgroundColor: palette.background,
          borderColor: palette.textSecondary,
          color: palette.textPrimary,
        }]}
      />
    </View>
  );
}

interface AuthButtonProps {
  readonly label: string;
  readonly icon?: ReactNode;
  readonly onPress: () => void;
  readonly secondary?: boolean;
  readonly busy?: boolean;
  readonly disabled?: boolean;
}

export function AuthButton({ label, icon, onPress, secondary = false, busy = false, disabled = false }: AuthButtonProps) {
  const { palette } = useTheme();
  const blocked = disabled || busy;
  const color = secondary ? palette.textPrimary : palette.primaryContent;

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ busy, disabled: blocked }}
      disabled={blocked}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        {
          backgroundColor: secondary
            ? pressed ? palette.background : palette.surface
            : pressed ? palette.primaryPressed : palette.primary,
          borderColor: secondary ? palette.textSecondary : 'transparent',
          opacity: disabled ? 0.65 : 1,
        },
      ]}
    >
      {busy ? <ActivityIndicator color={color} accessible={false} /> : icon}
      <Text style={[styles.buttonText, { color }]}>{label}</Text>
    </Pressable>
  );
}

export function AuthMessage({ children, alert = false }: PropsWithChildren<{ readonly alert?: boolean }>) {
  const { palette } = useTheme();

  return (
    <Text
      accessibilityRole={alert ? 'alert' : undefined}
      accessibilityLiveRegion={alert ? 'polite' : undefined}
      style={[styles.message, { color: alert ? palette.textPrimary : palette.textSecondary }]}
    >
      {children}
    </Text>
  );
}

export function isEmailAddress(value: string): boolean {
  return /^[^\s@]+@[^\s@]+$/.test(value.trim());
}

const styles = StyleSheet.create({
  safeArea: { flex: 1 },
  scrollContent: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xl },
  content: { width: '100%', maxWidth: 440, gap: spacing.xl },
  brand: { flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  mark: {
    width: 44,
    height: 44,
    borderRadius: radii.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  markText: { fontSize: typography.size.sm, fontWeight: typography.weight.bold },
  brandName: { flexShrink: 1, fontSize: typography.size.base, fontWeight: typography.weight.semibold },
  panel: { borderWidth: 1, borderRadius: radii.xl, padding: spacing.xl, gap: spacing.base },
  heading: { gap: spacing.xs, marginBottom: spacing.xs },
  title: { fontSize: typography.size.title, lineHeight: typography.lineHeight.title, fontWeight: typography.weight.bold },
  message: { fontSize: typography.size.sm, lineHeight: typography.lineHeight.sm },
  field: { gap: spacing.sm },
  fieldLabel: { fontSize: typography.size.sm, fontWeight: typography.weight.semibold },
  input: {
    ...touchTarget,
    borderWidth: 1,
    borderRadius: radii.md,
    fontSize: typography.size.base,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.md,
  },
  button: {
    ...touchTarget,
    borderWidth: 1,
    borderRadius: radii.md,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.base,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
  },
  buttonText: { flexShrink: 1, fontSize: typography.size.base, fontWeight: typography.weight.semibold, textAlign: 'center' },
});
