import React from 'react';
import { View, type ViewProps } from 'react-native';

export function SafeAreaView({
  children,
  style,
  ...rest
}: ViewProps & { edges?: readonly string[] }) {
  return (
    <View style={style} {...rest}>
      {children}
    </View>
  );
}

export function SafeAreaProvider({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}

export function useSafeAreaInsets() {
  return { top: 0, right: 0, bottom: 0, left: 0 };
}
