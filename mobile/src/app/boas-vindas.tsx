import { router } from 'expo-router';
import { Image, StyleSheet, View } from 'react-native';
import { AuthButton, AuthScreen } from '../components/auth/AuthScreen';

const foto = 'https://images.unsplash.com/photo-1775993699105-4d18bcac7e54?auto=format&fit=crop&w=840&q=75';

export default function BoasVindas() {
  return (
    <AuthScreen title="Sua rotina fitness em um só lugar" description="Organize seus treinos, acompanhe sua alimentação e veja sua evolução.">
      <View style={styles.foto}>
        <Image source={{ uri: foto }} style={StyleSheet.absoluteFill} resizeMode="cover" accessibilityLabel="Halteres organizados em uma academia" />
      </View>
      <AuthButton label="Começar agora" onPress={() => router.push('/cadastro')} />
      <AuthButton label="Já tenho conta" secondary onPress={() => router.push('/login')} />
    </AuthScreen>
  );
}

const styles = StyleSheet.create({
  foto: { height: 148, borderRadius: 16, backgroundColor: '#172018', overflow: 'hidden' },
});
