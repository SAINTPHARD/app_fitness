import { Bell, ChevronRight, Dumbbell, Home, Menu, Moon, Settings, Sun, TrendingUp, Utensils, User, X } from 'lucide-react-native';
import type { Href } from 'expo-router';
import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '../../contexts/ThemeContext';
import { useCurrentUser } from '../../hooks/useCurrentUser';
import { spacing } from '../../theme/tokens';

const opcoes = [
  { href: '/inicio' as Href, label: 'Início', Icon: Home },
  { href: '/dieta' as Href, label: 'Plano alimentar', Icon: Utensils },
  { href: '/treinos' as Href, label: 'Treinos', Icon: Dumbbell },
  { href: '/evolucao' as Href, label: 'Evolução', Icon: TrendingUp },
  { href: '/relatorios' as Href, label: 'Relatórios', Icon: TrendingUp },
  { href: '/perfil' as Href, label: 'Perfil', Icon: User },
  { href: '/configuracoes' as Href, label: 'Configurações', Icon: Settings },
] as const;

function iniciais(nome: string | null | undefined): string {
  const partes = nome?.trim().split(/\s+/).filter(Boolean) ?? [];
  if (!partes.length) return 'SF';
  return `${partes[0]?.[0] ?? ''}${partes.length > 1 ? partes.at(-1)?.[0] ?? '' : partes[0]?.[1] ?? ''}`.toLocaleUpperCase('pt-BR');
}

export function CabecalhoGlobal() {
  const { palette, colorScheme, setPreference } = useTheme();
  const usuario = useCurrentUser();
  const [menuAberto, setMenuAberto] = useState(false);
  const nome = usuario.data?.nome?.trim().split(/\s+/)[0] ?? 'treinante';
  const hora = new Date().getHours();
  const saudacao = hora < 12 ? 'Bom dia' : hora < 18 ? 'Boa tarde' : 'Boa noite';

  const alternarTema = () => {
    void setPreference(colorScheme === 'dark' ? 'light' : 'dark')
      .catch(() => Alert.alert('Tema não atualizado', 'Não foi possível salvar sua preferência. Tente novamente.'));
  };

  return <>
    <View style={[styles.cabecalho, { backgroundColor: palette.surface, borderBottomColor: palette.border }]}>
      <Pressable accessibilityRole="button" accessibilityLabel="Abrir menu de navegação"
        onPress={() => setMenuAberto(true)} style={[styles.botao, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Menu size={21} color={palette.textPrimary} strokeWidth={2} />
      </Pressable>
      <View style={styles.saudaContainer}>
        <Text numberOfLines={1} ellipsizeMode="tail" style={[styles.sauda, { color: palette.textSecondary }]}>{saudacao},</Text>
        <Text numberOfLines={1} ellipsizeMode="tail" style={[styles.nomeSaudacao, { color: palette.textPrimary }]}>{nome} 👋</Text>
      </View>
      <Pressable accessibilityRole="button" accessibilityLabel="Notificações" onPress={() => Alert.alert('Notificações', 'Você não tem notificações novas.')}
        style={[styles.botaoCircular, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        <Bell size={19} color={palette.textPrimary} strokeWidth={1.8} />
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel={colorScheme === 'dark' ? 'Mudar para tema claro' : 'Mudar para tema escuro'} onPress={alternarTema}
        style={[styles.botaoCircular, { backgroundColor: palette.surface, borderColor: palette.border }]}>
        {colorScheme === 'dark' ? <Sun size={19} color={palette.textPrimary} strokeWidth={1.8} /> : <Moon size={19} color={palette.textPrimary} strokeWidth={1.8} />}
      </Pressable>
      <Pressable accessibilityRole="button" accessibilityLabel="Abrir perfil" onPress={() => router.navigate('/perfil')}
        style={[styles.avatar, { backgroundColor: '#d1fae5', borderColor: '#d1fae5' }]}>
        <Text style={[styles.avatarTexto, { color: '#0f766e' }]}>{iniciais(usuario.data?.nome)}</Text>
      </Pressable>
    </View>

    <Modal visible={menuAberto} transparent animationType="fade" onRequestClose={() => setMenuAberto(false)}>
      <View style={styles.fundoModal}>
        <Pressable accessibilityRole="button" accessibilityLabel="Fechar menu" style={StyleSheet.absoluteFill} onPress={() => setMenuAberto(false)} />
        <View style={[styles.menu, { backgroundColor: palette.surface, borderColor: palette.border }]}>
          <View style={styles.menuCabecalho}>
            <View style={styles.menuIdentidade}>
              <View style={[styles.avatarMenu, { backgroundColor: `${palette.primary}18` }]}>
                <Text style={[styles.avatarTexto, { color: palette.primary }]}>{iniciais(usuario.data?.nome)}</Text>
              </View>
              <View style={styles.menuNomeBox}>
                <Text numberOfLines={1} style={[styles.menuNome, { color: palette.textPrimary }]}>{usuario.data?.nome ?? 'System Fitness'}</Text>
                {usuario.data?.email ? <Text numberOfLines={1} style={[styles.menuEmail, { color: palette.textSecondary }]}>{usuario.data.email}</Text> : null}
              </View>
            </View>
            <Pressable accessibilityRole="button" accessibilityLabel="Fechar menu" onPress={() => setMenuAberto(false)} style={styles.fecharMenu}>
              <X size={20} color={palette.textSecondary} />
            </Pressable>
          </View>
          <View style={styles.opcoesMenu}>
            {opcoes.map(({ href, label, Icon }) => <Pressable key={label} accessibilityRole="button" onPress={() => {
              setMenuAberto(false);
              router.navigate(href);
            }} style={({ pressed }) => [styles.itemMenu, { backgroundColor: pressed ? palette.surfaceMuted : 'transparent' }]}>
              <Icon size={19} color={palette.primary} strokeWidth={1.9} />
              <Text style={[styles.itemMenuTexto, { color: palette.textPrimary }]}>{label}</Text>
              <ChevronRight size={17} color={palette.textSecondary} />
            </Pressable>)}
          </View>
        </View>
      </View>
    </Modal>
  </>;
}

const styles = StyleSheet.create({
  cabecalho: { minHeight: 70, paddingHorizontal: 12, paddingVertical: 8, flexDirection: 'row', alignItems: 'center', gap: 6, borderBottomWidth: 1 },
  botao: { width: 40, height: 40, borderWidth: 1, borderRadius: 13, alignItems: 'center', justifyContent: 'center' },
  botaoCircular: { width: 40, height: 40, borderWidth: 1, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  saudaContainer: { flex: 1, minWidth: 45, gap: 1 },
  sauda: { fontSize: 11, lineHeight: 14, fontWeight: '500' }, nomeSaudacao: { fontSize: 15, lineHeight: 19, fontWeight: '700' },
  avatar: { width: 40, height: 40, borderWidth: 1, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  avatarTexto: { fontSize: 14, fontWeight: '800', letterSpacing: 0.3 },
  fundoModal: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(12, 18, 15, 0.45)' },
  menu: { borderTopWidth: 1, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: spacing.base, paddingTop: spacing.lg, paddingBottom: spacing.xxl, gap: spacing.base },
  menuCabecalho: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: spacing.md },
  menuIdentidade: { flex: 1, flexDirection: 'row', alignItems: 'center', gap: spacing.md },
  avatarMenu: { width: 48, height: 48, borderRadius: 16, alignItems: 'center', justifyContent: 'center' },
  menuNomeBox: { flex: 1, gap: 3 }, menuNome: { fontSize: 15, fontWeight: '700' }, menuEmail: { fontSize: 12 },
  fecharMenu: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  opcoesMenu: { gap: 4 },
  itemMenu: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, borderRadius: 12 },
  itemMenuTexto: { flex: 1, fontSize: 15, fontWeight: '600' },
});
