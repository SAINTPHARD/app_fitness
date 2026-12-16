const { defineConfig } = require('eslint/config');
const expoConfig = require('eslint-config-expo/flat');

module.exports = defineConfig([
  expoConfig,
  { settings: { 'import/resolver': { node: { extensions: ['.js', '.jsx', '.ts', '.tsx'] } } } },
  { ignores: ['dist/**', '.expo/**', 'coverage/**', 'expo-env.d.ts'] },
]);
