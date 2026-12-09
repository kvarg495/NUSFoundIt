import { Stack } from 'expo-router';
import { AuthProvider } from '../contexts/AuthContext';
import { screenOptions } from '../styles/globalStyles';

export default function RootLayout() {
  return (
    <AuthProvider>
    <Stack screenOptions={screenOptions}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="login" options={{ headerShown: false }} />
      {/* clear info when viewing */}
      <Stack.Screen name="item-details" options={{ title: 'Item Details', headerBackButtonDisplayMode: "minimal" }} />
    </Stack>
    </AuthProvider>
  );
}
