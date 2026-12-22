import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { useCallback, useEffect, useState } from "react";
import { Platform } from "react-native";

const ANDROID_CHANNEL_ID = "default";

// Agar notifikasi tetap tampil saat app terbuka (foreground).
// Catatan: Jika pakai Expo SDK 52 ke bawah, ganti shouldShowBanner & shouldShowList
// menjadi -> shouldShowAlert: true
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});

export interface NotificationPayload {
  title?: string;
  body?: string;
  data?: Record<string, unknown>;
}

export function useNotificationLogic() {
  const [expoPushToken, setExpoPushToken] = useState<string | null>(null);
  const [lastNotification, setLastNotification] =
    useState<Notifications.Notification | null>(null);
  const [lastResponse, setLastResponse] =
    useState<Notifications.NotificationResponse | null>(null);
  const [isLoadingToken, setIsLoadingToken] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Listener untuk menangkap notifikasi masuk & saat notifikasi di-tap
  useEffect(() => {
    const receivedSubscription = Notifications.addNotificationReceivedListener(
      (notification) => {
        setLastNotification(notification);
      },
    );

    const responseSubscription =
      Notifications.addNotificationResponseReceivedListener((response) => {
        setLastResponse(response);
        // Tempat handle navigasi ketika user menekan notifikasi
      });

    return () => {
      receivedSubscription.remove();
      responseSubscription.remove();
    };
  }, []);

  /**
   * Function 1: Notifikasi lokal instan (muncul langsung tanpa delay)
   */
  const sendInstantLocalNotification = useCallback(
    async ({
      title = "Notifikasi Lokal",
      body = "Ini notifikasi lokal instan dari perangkat.",
      data = {},
    }: NotificationPayload = {}): Promise<boolean> => {
      try {
        setError(null);

        // Android 8+ wajib punya channel sebelum menampilkan notifikasi.
        // Di Android 13+, buat channel dulu sebelum meminta permission.
        if (Platform.OS === "android") {
          await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
            name: "Default",
            importance: Notifications.AndroidImportance.MAX,
            vibrationPattern: [0, 250, 250, 250],
            lightColor: "#FF231F7C",
          });
        }

        const { status: existingStatus } =
          await Notifications.getPermissionsAsync();
        let finalStatus = existingStatus;

        if (existingStatus !== "granted") {
          const { status } = await Notifications.requestPermissionsAsync();
          finalStatus = status;
        }

        if (finalStatus !== "granted") {
          setError("Izin notifikasi belum diberikan.");
          return false;
        }

        await Notifications.scheduleNotificationAsync({
          content: {
            title,
            body,
            data,
            sound: true,
            priority: Notifications.AndroidNotificationPriority.MAX,
          },
          trigger: null, // null = tampil instan detik itu juga
        });

        return true;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Gagal mengirim notif lokal.";
        setError(message);
        return false;
      }
    },
    [],
  );

  /**
   * Function 2: Registrasi & ambil Expo Push Token untuk menerima
   * notifikasi dari Expo Push Tool (via Firebase/FCM di Android)
   */
  const setupExpoPushNotification = useCallback(async (): Promise<
    string | null
  > => {
    try {
      setIsLoadingToken(true);
      setError(null);

      // Android 13+ butuh channel sebelum request permission
      if (Platform.OS === "android") {
        await Notifications.setNotificationChannelAsync(ANDROID_CHANNEL_ID, {
          name: "Default",
          importance: Notifications.AndroidImportance.MAX,
          vibrationPattern: [0, 250, 250, 250],
          lightColor: "#FF231F7C",
        });
      }

      if (!Device.isDevice) {
        setError(
          "Push notification dari Expo Push Tool membutuhkan perangkat Android fisik.",
        );
        return null;
      }

      const { status: existingStatus } =
        await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;

      if (existingStatus !== "granted") {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }

      if (finalStatus !== "granted") {
        setError("Izin notifikasi ditolak oleh pengguna.");
        return null;
      }

      const projectId =
        Constants?.expoConfig?.extra?.eas?.projectId ??
        Constants?.easConfig?.projectId;

      if (!projectId) {
        setError(
          "EAS projectId tidak ditemukan. Pastikan project sudah terhubung ke EAS (extra.eas.projectId di app.json).",
        );
        return null;
      }

      // Token inilah yang terhubung ke FCM Android via kredensial Firebase di EAS
      const tokenResult = await Notifications.getExpoPushTokenAsync({
        projectId,
      });

      const token = tokenResult.data;
      setExpoPushToken(token);

      return token;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Gagal mengambil Expo Push Token.";
      setError(message);
      return null;
    } finally {
      setIsLoadingToken(false);
    }
  }, []);

  return {
    // State
    expoPushToken,
    lastNotification,
    lastResponse,
    isLoadingToken,
    error,
    // Dua fungsi utama
    sendInstantLocalNotification,
    setupExpoPushNotification,
  };
}
