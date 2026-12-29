import { ThemeContext } from "@/context/ThemeContext";
import { homeTheme } from "@/styles/homeDashboard";
import { bs } from "@/styles/homeBooking";
import { SymbolView } from "expo-symbols";
import { useContext, useEffect, useState } from "react";import {
  ActivityIndicator, Keyboard,KeyboardAvoidingView, Platform, Pressable,
  ScrollView, Text, TextInput, View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { useLoginLogic } from "../hooks/loginLogic";

export default function LoginScreen() {
  const { role, setRole, errorMsg, loading, isRegistering,
    setIsRegistering, handleLogin, inputList, roles } = useLoginLogic();
  const { isDarkMode, toggleDarkMode } = useContext(ThemeContext);
  const t = homeTheme(isDarkMode);
  const [showPassword, setShowPassword] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  useEffect(() => {
    const showSubscription = Keyboard.addListener(
      "keyboardDidShow",
      () => setKeyboardVisible(true)
    );

    const hideSubscription = Keyboard.addListener(
      "keyboardDidHide",
      () => setKeyboardVisible(false)
    );

    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  return (
    <SafeAreaView style={[bs.page, { backgroundColor: t.bg }]}>
      <KeyboardAvoidingView
        style={{ flex: 1 }}
        behavior={Platform.OS === "ios" ? "padding" : "height"}
      >
        <ScrollView
          style={{ flex: 1 }}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="none"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{
            flexGrow: 1,
            padding: 22,
            paddingBottom: 28,
            justifyContent: keyboardVisible ? "flex-start" : "center",
            gap: keyboardVisible ? 12 : 20,
          }}
        >
          <View style={{ flexDirection: "row", justifyContent: "flex-end" }}>
            <Pressable accessibilityLabel="Ubah tema" onPress={toggleDarkMode} style={[bs.back, { borderColor: t.border, backgroundColor: t.card }]}>
              <SymbolView name={{ android: isDarkMode ? "light_mode" : "dark_mode", ios: isDarkMode ? "sun.max" : "moon", web: isDarkMode ? "light_mode" : "dark_mode" }} size={23} tintColor={t.green} />
            </Pressable>
          </View>
          {!keyboardVisible && (
            <View
              style={[
                bs.hero,
                {
                  backgroundColor: t.hero,
                  gap: 14,
                },
              ]}
            >
              <SymbolView
                name={{
                  android: "home",
                  web: "home",
                  ios: "house",
                }}
                size={46}
                tintColor="#FFFFFF"
              />

              <Text
                style={{
                  color: "#FFFFFF",
                  fontSize: 30,
                  fontWeight: "800",
                  letterSpacing: -1,
                }}
              >
                SapuJagat
              </Text>

              <Text
                style={{
                  color: "#D8F1E2",
                  lineHeight: 23,
                  fontSize: 15,
                }}
              >
                Rumah bersih, hidup lebih nyaman.
              </Text>
            </View>
          )}
          <View style={[bs.card, { backgroundColor: t.card, borderColor: t.border, gap: 16 }]}>
            <Text style={[bs.heading, { color: t.text }]}>{isRegistering ? "Buat akun" : "Selamat datang"}</Text>
            <Text style={[bs.muted, { color: t.muted }]}>{isRegistering ? "Pilih peran sesuai kebutuhan Anda." : "Masuk untuk mengelola layanan kebersihan rumah."}</Text>

            {isRegistering && (
              <View style={bs.row}>
                {roles.map((item) => (
                  <Pressable key={item} onPress={() => setRole(item)} disabled={loading} style={[bs.pill, { flex: 1, backgroundColor: role === item ? t.soft : t.card, borderColor: role === item ? t.green : t.border }]}>
                    <Text style={[bs.label, { color: role === item ? t.green : t.text, textAlign: "center" }]}>{item === "customer" ? "Penghuni rumah" : "Cleaner"}</Text>
                  </Pressable>
                ))}
              </View>
            )}

            {inputList.map((item) => (
              <View key={item.id} style={{ gap: 7 }}>
                <Text style={[bs.label, { color: t.text }]}>{item.label}</Text>
                <View style={[bs.row, { borderWidth: 1, borderColor: t.border, borderRadius: 13, paddingRight: 10 }]}>
                  <TextInput value={item.value} onChangeText={item.onChange} placeholder={item.placeholder}
                    placeholderTextColor={t.muted} secureTextEntry={item.secure && !showPassword}
                    autoCapitalize={item.id === "fullName" ? "words" : "none"}
                    keyboardType={item.id === "email" ? "email-address" : "default"}
                    editable={!loading} style={[bs.input, { borderWidth: 0, flex: 1, color: t.text }]} />
                  {item.secure && <Pressable accessibilityLabel={showPassword ? "Sembunyikan password" : "Tampilkan password"} onPress={() => setShowPassword((prev) => !prev)}>
                    <SymbolView name={{ android: showPassword ? "visibility_off" : "visibility", web: showPassword ? "visibility_off" : "visibility", ios: showPassword ? "eye.slash" : "eye" }} size={21} tintColor={t.green} />
                  </Pressable>}
                </View>
              </View>
            ))}

            {!!errorMsg && <View style={{ padding: 12, backgroundColor: t.redBg, borderRadius: 12 }}>
              <Text style={{ color: t.red }}>{errorMsg}</Text>
            </View>}
            <Pressable disabled={loading} onPress={handleLogin} style={[bs.action, { backgroundColor: t.hero, opacity: loading ? 0.65 : 1 }]}>
              {loading ? <ActivityIndicator color="#FFFFFF" /> : <Text style={bs.actionText}>{isRegistering ? "Daftar akun" : "Masuk"}</Text>}
            </Pressable>
            <Pressable disabled={loading} onPress={() => setIsRegistering(!isRegistering)}>
              <Text style={{ textAlign: "center", fontWeight: "600", color: t.green }}>{isRegistering ? "Sudah punya akun? Masuk" : "Belum punya akun? Daftar"}</Text>
            </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
