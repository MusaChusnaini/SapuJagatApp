import { useAuth } from "@/context/AuthContext";
import { ThemeContext } from "@/context/ThemeContext";
import { homeTheme } from "@/styles/homeDashboard";
import { bs } from "@/styles/homeBooking";
import { SymbolView } from "expo-symbols";
import { useContext, useState } from "react";
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function CleanerVerificationScreen() {
  const { profile, retryProfile, signOut } = useAuth();
  const { isDarkMode } = useContext(ThemeContext);
  const t = homeTheme(isDarkMode);

  const [loggingOut, setLoggingOut] = useState(false);
  const [error, setError] = useState("");

  const status = profile?.cleanerApplicationStatus;
  const rejected = status === "rejected";

  async function logout() {
    if (loggingOut) return;

    setLoggingOut(true);
    setError("");

    try {
      await signOut();
    } catch {
      setError("Gagal keluar. Silakan coba kembali.");
    } finally {
      setLoggingOut(false);
    }
  }

  return (
    <SafeAreaView
      style={[bs.page, { backgroundColor: t.bg }]}
    >
      <ScrollView
        contentContainerStyle={{
          flexGrow: 1,
          justifyContent: "center",
          padding: 24,
          gap: 20,
        }}
      >
        <View
          style={{
            alignItems: "center",
            gap: 8,
          }}
        >
          <SymbolView
            name={{
              android: "cleaning_services",
              ios: "sparkles",
              web: "cleaning_services",
            }}
            size={36}
            tintColor={t.green}
          />

          <Text
            style={{
              color: t.text,
              fontSize: 26,
              fontWeight: "800",
            }}
          >
            SapuJagat
          </Text>
        </View>

        <View
          style={[
            bs.card,
            {
              backgroundColor: t.card,
              borderColor: t.border,
              alignItems: "center",
              padding: 26,
              gap: 18,
            },
          ]}
        >
          <View
            style={{
              width: 80,
              height: 80,
              borderRadius: 40,
              backgroundColor: rejected
                ? t.redBg
                : t.amberBg,
              justifyContent: "center",
              alignItems: "center",
            }}
          >
            <SymbolView
              name={{
                android: rejected ? "cancel" : "hourglass_top",
                ios: rejected ? "xmark.circle" : "hourglass",
                web: rejected ? "cancel" : "hourglass_top",
              }}
              size={38}
              tintColor={rejected ? t.red : t.amber}
            />
          </View>

          <Text
            style={[
              bs.heading,
              {
                color: t.text,
                textAlign: "center",
              },
            ]}
          >
            {rejected
              ? "Pengajuan ditolak"
              : "Menunggu verifikasi"}
          </Text>

          <Text
            style={[
              bs.text,
              {
                color: t.muted,
                textAlign: "center",
              },
            ]}
          >
            Halo, {profile?.full_name || "Calon Cleaner"}.
            {rejected
              ? " Pengajuan Anda belum disetujui. Silakan hubungi pengelola."
              : " Pengajuan Cleaner Anda sedang diperiksa oleh pengelola SapuJagat."}
          </Text>

          <View
            style={{
              backgroundColor: rejected
                ? t.redBg
                : t.amberBg,
              padding: 10,
              borderRadius: 20,
            }}
          >
            <Text
              style={{
                color: rejected ? t.red : t.amber,
                fontWeight: "700",
              }}
            >
              {rejected
                ? "Ditolak"
                : "Dalam proses verifikasi"}
            </Text>
          </View>

          {!rejected && (
            <Text
              style={[
                bs.muted,
                {
                  color: t.muted,
                  textAlign: "center",
                },
              ]}
            >
              Anda dapat menerima pekerjaan setelah akun
              disetujui.
            </Text>
          )}

          {!!error && (
            <Text style={{ color: t.red }}>
              {error}
            </Text>
          )}

          <Pressable
            disabled={loggingOut}
            onPress={retryProfile}
            style={[
              bs.action,
              {
                backgroundColor: t.hero,
                width: "100%",
              },
            ]}
          >
            <Text style={bs.actionText}>
              Periksa status verifikasi
            </Text>
          </Pressable>

          <Pressable
            disabled={loggingOut}
            onPress={logout}
            style={[
              bs.action,
              {
                backgroundColor: t.soft,
                width: "100%",
              },
            ]}
          >
            {loggingOut ? (
              <ActivityIndicator color={t.green} />
            ) : (
              <Text
                style={{
                  color: t.green,
                  fontWeight: "700",
                }}
              >
                Keluar akun
              </Text>
            )}
          </Pressable>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}