import React from 'react';
import { KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import type { KeyboardAvoidingViewProps } from 'react-native';

export function KeyboardAwareContainer(props: KeyboardAvoidingViewProps) {
  return (
    <KeyboardAvoidingView
      {...props}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      style={[styles.container, props.style]}
    />
  );
}

const styles = StyleSheet.create({ container: { flex: 1 } });
