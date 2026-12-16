import { Tabs } from 'expo-router';
import { Apple, Dumbbell, House, UserRound } from 'lucide-react-native';
import { CabecalhoGlobal } from '../../components/dashboard/CabecalhoGlobal';
import { useTheme } from '../../contexts/ThemeContext';

const abas = [
  { rota: 'inicio', titulo: 'Início', Icon: House },
  { rota: 'dieta', titulo: 'Dietas', Icon: Apple },
  { rota: 'treinos', titulo: 'Treinos', Icon: Dumbbell },
  { rota: 'perfil', titulo: 'Perfil', Icon: UserRound },
] as const;

export default function LayoutAbas() {
  const { palette } = useTheme();
  return (
    <Tabs screenOptions={{
      header: () => <CabecalhoGlobal />,
      headerStyle: { backgroundColor: palette.surface },
      headerShadowVisible: false,
      sceneStyle: { backgroundColor: palette.background },
      tabBarStyle: { backgroundColor: palette.surface, borderTopColor: palette.border },
      tabBarActiveTintColor: palette.primary,
      tabBarInactiveTintColor: palette.textSecondary,
      tabBarLabelStyle: { fontSize: 11, fontWeight: '600' },
    }}>
      {abas.map(({ rota, titulo, Icon }) => (
        <Tabs.Screen key={rota} name={rota} options={{ title: titulo,
          tabBarIcon: ({ focused }) => <Icon size={21}
            color={focused ? palette.primary : palette.textSecondary} strokeWidth={focused ? 2.4 : 1.8} />,
        }} />
      ))}
      <Tabs.Screen name="evolucao" options={{ href: null, title: 'Evolução' }} />
      <Tabs.Screen name="relatorios" options={{ href: null, title: 'Relatórios' }} />
    </Tabs>
  );
}
