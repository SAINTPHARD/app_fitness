import type { ExpoConfig } from 'expo/config';

const appEnv = process.env.EXPO_PUBLIC_APP_ENV?.trim() || 'development';
const apiUrl = process.env.EXPO_PUBLIC_API_URL?.trim() ?? '';
const allowedEnvironments = ['development', 'preview', 'production'] as const;

if (!allowedEnvironments.includes(appEnv as (typeof allowedEnvironments)[number])) {
  throw new Error('EXPO_PUBLIC_APP_ENV must be development, preview, or production.');
}
if (appEnv === 'production' && !apiUrl) {
  throw new Error('EXPO_PUBLIC_API_URL is required in production.');
}
if (apiUrl) {
  let parsed: URL;
  try {
    parsed = new URL(apiUrl);
  } catch {
    throw new Error('EXPO_PUBLIC_API_URL must be a valid absolute URL.');
  }
  if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
    throw new Error('EXPO_PUBLIC_API_URL must use HTTP or HTTPS.');
  }
  if (appEnv !== 'development' && parsed.protocol !== 'https:') {
    throw new Error('EXPO_PUBLIC_API_URL must use HTTPS outside development.');
  }
  if (parsed.username || parsed.password) {
    throw new Error('EXPO_PUBLIC_API_URL must not include credentials.');
  }
  if (apiUrl.includes('?') || apiUrl.includes('#')) {
    throw new Error('EXPO_PUBLIC_API_URL must not include a query or fragment.');
  }
}

const config: ExpoConfig = {
  name: 'System Fitness',
  slug: 'system-fitness-mobile',
  owner: 'robedsondevs-team',
  version: '1.0.0',
  icon: './assets/images/system-fitness-icon.png',
  scheme: 'systemfitness',
  orientation: 'portrait',
  userInterfaceStyle: 'automatic',
  newArchEnabled: true,
  plugins: [
    'expo-router',
    'expo-dev-client',
    'expo-secure-store',
    'expo-sharing',
    ['expo-splash-screen', {
      image: './assets/images/system-fitness-splash.png',
      imageWidth: 180,
      resizeMode: 'contain',
      backgroundColor: '#f5f6f2',
      dark: { backgroundColor: '#111613' },
    }],
    ['expo-image-picker', {
      photosPermission: 'O System Fitness acessa suas fotos quando você escolhe uma imagem para analisar uma refeição ou registrar seu progresso.',
      cameraPermission: 'O System Fitness acessa a câmera quando você escolhe fotografar uma refeição ou registrar seu progresso.',
      microphonePermission: false,
    }],
  ],
  experiments: { typedRoutes: true },
  extra: { appEnv, eas: { projectId: '9fd42202-1e62-42be-9bdb-79b97c0ef1c0' } },
  ios: { supportsTablet: true, bundleIdentifier: 'com.saintphard.systemfitness' },
  android: {
    package: 'com.saintphard.systemfitness',
    adaptiveIcon: {
      foregroundImage: './assets/images/system-fitness-foreground.png',
      monochromeImage: './assets/images/system-fitness-foreground.png',
      backgroundColor: '#0f766e',
    },
  },
};

export default config;
