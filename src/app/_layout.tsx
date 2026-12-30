import { AnimatedSplashOverlay } from "@/components/animated-icon";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { HomeBookingProvider } from "@/context/HomeBookingContext";
import { ThemeProvider } from "@/context/ThemeContext";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { ActivityIndicator, Alert, Button, StyleSheet, Text, View } from "react-native";

SplashScreen.preventAutoHideAsync();

function RootNavigator() {
  const { session, profile, loading, profileError, retryProfile, signOut } = useAuth();
  const authenticated = !!session && !!profile && !loading;

  const requiresVerification =
    authenticated &&
    profile?.role === "customer" &&
    profile.cleanerApplicationStatus !== null;

  const canAccessDashboard =
    authenticated && !requiresVerification;

  const isCustomer =
    canAccessDashboard && profile?.role === "customer";

  return (
    <View style={{ flex: 1 }}>
      <Stack screenOptions={{ headerShown: false }}>

        <Stack.Protected guard={!authenticated}>
          <Stack.Screen name="index" />
        </Stack.Protected>

        <Stack.Protected guard={requiresVerification}>
          <Stack.Screen name="cleaner-verification/index" />
        </Stack.Protected>

        <Stack.Protected guard={canAccessDashboard}>
          <Stack.Screen name="dashboard/index" />
          <Stack.Screen name="dashboard/location" />
          <Stack.Screen name="dashboard/calendar" />

          <Stack.Protected guard={isCustomer}>
            <Stack.Screen name="cleaner-info/index" />
            <Stack.Screen name="konfirmasi-penyewaan/index" />
          </Stack.Protected>
        </Stack.Protected>

        <Stack.Protected guard={false}>
          <Stack.Screen name="explore" />
        </Stack.Protected>

      </Stack>


      {(loading || profileError) && (
        <View style={styles.overlay}>
          {loading ? (
            <>
              <ActivityIndicator size="large" color="#166534" />
              <Text>Memeriksa sesi dan profil...</Text>
            </>
          ) : (
            <>
              <Text>{profileError}</Text>
              <Button title="Coba lagi" onPress={retryProfile} />
              <Button title="Keluar" onPress={() => {
                signOut().catch(() => Alert.alert("Gagal logout", "Coba lagi."));
              }} />
            </>
          )}
        </View>
      )}

      <AnimatedSplashOverlay />
    </View>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <HomeBookingProvider>
          <RootNavigator />
        </HomeBookingProvider>
      </AuthProvider>
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  overlay: {
    ...StyleSheet.absoluteFill,
    backgroundColor: "#FFFFFF",
    justifyContent: "center",
    alignItems: "center",
    gap: 16,
    padding: 24,
    zIndex: 1001,
  },
});
