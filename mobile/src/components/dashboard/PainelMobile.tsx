import type { PropsWithChildren, ReactNode } from 'react';
import { ArrowRight } from 'lucide-react-native';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { spacing, typography } from '../../theme/tokens';

export function PainelMobile({ children, footer }: PropsWithChildren<{ footer?: ReactNode }>) {
  const { palette } = useTheme();
  return <View style={[styles.painel, { backgroundColor: palette.background }]}>
    <ScrollView style={styles.rolagem} contentContainerStyle={[styles.conteudo, footer ? styles.conteudoComRodape : null]}>
      <View style={styles.coluna}>{children}</View>
    </ScrollView>
    {footer ? <View style={[styles.rodape, { backgroundColor: palette.surface, borderTopColor: palette.border }]}>{footer}</View> : null}
  </View>;
}

export function CartaoMobile({ titulo, children, action }: PropsWithChildren<{ titulo: string; action?: { label: string; onPress: () => void } }>) {
  const { palette } = useTheme();
  return <View style={[styles.cartao, { backgroundColor: palette.surface, borderColor: palette.border }]}>
    {action ? <View style={styles.cabecalhoCartao}>
      <Text accessibilityRole="header" style={[styles.titulo, styles.tituloComAcao, { color: palette.textPrimary }]}>{titulo}</Text>
      <Pressable accessibilityRole="button" onPress={action.onPress} style={styles.acaoCabecalho}>
        <Text style={[styles.textoAcaoCabecalho, { color: palette.primary }]}>{action.label}</Text><ArrowRight size={15} color={palette.primary} />
      </Pressable>
    </View> : <Text accessibilityRole="header" style={[styles.titulo, { color: palette.textPrimary }]}>{titulo}</Text>}
    {children}
  </View>;
}

export function PainelEmMigracao({ titulo, descricao }: { titulo: string; descricao: string }) {
  return <PainelMobile><CartaoMobile titulo={titulo}><TextoPainel>{descricao}</TextoPainel></CartaoMobile></PainelMobile>;
}

export function TextoPainel({ children }: PropsWithChildren) {
  const { palette } = useTheme();
  return <Text style={[styles.texto, { color: palette.textSecondary }]}>{children}</Text>;
}

const styles = StyleSheet.create({
  painel: { flex: 1 }, rolagem: { flex: 1 },
  conteudo: { alignItems: 'center', padding: spacing.base, paddingBottom: spacing.huge + spacing.base }, conteudoComRodape: { paddingBottom: spacing.xxl },
  coluna: { width: '100%', maxWidth: 640, gap: spacing.base },
  rodape: { borderTopWidth: 1, paddingHorizontal: spacing.base, paddingTop: spacing.sm, paddingBottom: spacing.sm },
  cartao: { borderWidth: 1, borderRadius: 16, padding: spacing.md, gap: spacing.md, elevation: 1, shadowColor: '#172018', shadowOpacity: 0.04, shadowRadius: 8, shadowOffset: { width: 0, height: 2 } },
  cabecalhoCartao: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.sm },
  tituloComAcao: { flex: 1 }, acaoCabecalho: { minHeight: 40, flexDirection: 'row', alignItems: 'center', gap: 3 }, textoAcaoCabecalho: { fontSize: 13, fontWeight: '700' },
  titulo: { fontSize: typography.size.lg, lineHeight: typography.lineHeight.lg, fontWeight: '700' },
  texto: { fontSize: typography.size.base, lineHeight: typography.lineHeight.base },
});
