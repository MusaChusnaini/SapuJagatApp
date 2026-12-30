import Constants from "expo-constants";
import * as Device from "expo-device";
import * as Notifications from "expo-notifications";
import { useCallback, useEffect, useRef, useState } from "react";
import { Platform } from "react-native";

export const DEFAULT_CHANNEL_ID = "default";
export const ALARM_CHANNEL_ID = "alarm-channel";

// Agar notifikasi tetap tampil saat app sedang terbuka (foreground)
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
  const [scheduledJobNotifId, setScheduledJobNotifId] = useState<string | null>(
    null,
  );
  const scheduledJobNotifIdRef = useRef<string | null>(null);

  // Siapkan channel notifikasi Android
  const ensureAndroidChannels = useCallback(async () => {
    if (Platform.OS !== "android") return;

    await Notifications.setNotificationChannelAsync(DEFAULT_CHANNEL_ID, {
      name: "Default",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 250, 250, 250],
      lightColor: "#007AFF",
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    });

    await Notifications.setNotificationChannelAsync(ALARM_CHANNEL_ID, {
      name: "Simulasi & Pengingat Pekerjaan",
      importance: Notifications.AndroidImportance.MAX,
      vibrationPattern: [0, 500, 300, 500, 300, 500],
      lightColor: "#38A169",
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.PUBLIC,
    });
  }, []);

  const ensureNotificationPermission =
    useCallback(async (): Promise<boolean> => {
      const { status: existingStatus } =
        await Notifications.getPermissionsAsync();
      let finalStatus = existingStatus;

      if (existingStatus !== "granted") {
        const { status } = await Notifications.requestPermissionsAsync();
        finalStatus = status;
      }

      if (finalStatus !== "granted") {
        console.log("[Notification] Izin notifikasi belum diberikan.");
        return false;
      }

      return true;
    }, []);

  // Listener notifikasi masuk & saat notifikasi di-tap
  useEffect(() => {
    const receivedSubscription = Notifications.addNotificationReceivedListener(
      (notification) => {
        setLastNotification(notification);

        if (notification.request.content.data?.type === "job_finished") {
          scheduledJobNotifIdRef.current = null;
          setScheduledJobNotifId(null);
        }
      },
    );

    const responseSubscription =
      Notifications.addNotificationResponseReceivedListener((response) => {
        setLastResponse(response);
      });

    return () => {
      receivedSubscription.remove();
      responseSubscription.remove();
    };
  }, []);

  /**
   * Function 1: Notifikasi lokal instan (saat konfirmasi penyewaan / pekerjaan dimulai)
   */
  const sendInstantLocalNotification = useCallback(
    async ({
      title = "Notifikasi Lokal",
      body = "Ini notifikasi lokal instan dari perangkat.",
      data = {},
    }: NotificationPayload = {}): Promise<boolean> => {
      try {
        await ensureAndroidChannels();

        const granted = await ensureNotificationPermission();
        if (!granted) return false;

        await Notifications.scheduleNotificationAsync({
          content: {
            title,
            body,
            data,
            sound: true,
            priority: Notifications.AndroidNotificationPriority.MAX,
          },
          trigger: null,
        });

        return true;
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Gagal mengirim notif lokal.";
        console.log("[Local Notification Error]:", message);
        return false;
      }
    },
    [ensureAndroidChannels, ensureNotificationPermission],
  );

  /**
   * Function 2: Ambil Expo Push Token (khusus untuk console.log & tes manual di expo.dev)
   */
  const setupExpoPushNotification = useCallback(async (): Promise<
    string | null
  > => {
    try {
      await ensureAndroidChannels();

      if (!Device.isDevice) {
        console.log(
          "[Expo Push Token] Tidak tersedia: membutuhkan perangkat Android fisik.",
        );
        return null;
      }

      const granted = await ensureNotificationPermission();
      if (!granted) return null;

      const projectId =
        Constants?.expoConfig?.extra?.eas?.projectId ??
        Constants?.easConfig?.projectId;

      if (!projectId) {
        console.log(
          "[Expo Push Token] EAS projectId tidak ditemukan di app.json (extra.eas.projectId).",
        );
        return null;
      }

      const tokenResult = await Notifications.getExpoPushTokenAsync({
        projectId,
      });

      const token = tokenResult.data;
      setExpoPushToken(token);
      console.log("[Push] Token perangkat berhasil diperoleh.");
      return token;
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Gagal mengambil Expo Push Token.";
      console.log("[Expo Push Token Error]:", message);
      return null;
    }
  }, [ensureAndroidChannels, ensureNotificationPermission]);

  /**
   * Function 3: Jadwalkan notifikasi lokal saat timer simulasi pekerjaan selesai
   */
  const scheduleJobFinishedNotification = useCallback(
    async ({
      seconds,
      cleanerName,
      serviceName,
      data = {},
    }: {
      seconds: number;
      cleanerName: string;
      serviceName: string;
      data?: Record<string, unknown>;
    }): Promise<string | null> => {
      try {
        await ensureAndroidChannels();

        const granted = await ensureNotificationPermission();
        if (!granted) return null;

        // Batalkan jadwal sebelumnya jika masih ada
        if (scheduledJobNotifIdRef.current) {
          await Notifications.cancelScheduledNotificationAsync(
            scheduledJobNotifIdRef.current,
          );
          scheduledJobNotifIdRef.current = null;
        }

        const safeSeconds = Math.max(1, Math.floor(seconds));

        const id = await Notifications.scheduleNotificationAsync({
          content: {
            title: "Pekerjaan Selesai!",
            body: `Layanan ${serviceName} telah selesai dikerjakan oleh ${cleanerName}.`,
            sound: true,
            priority: Notifications.AndroidNotificationPriority.MAX,
            data: {
              ...data,
              type: "job_finished",
              cleanerName,
              serviceName,
            },
          },
          trigger: {
            type: Notifications.SchedulableTriggerInputTypes.TIME_INTERVAL,
            seconds: safeSeconds,
            repeats: false,
            channelId: Platform.OS === "android" ? ALARM_CHANNEL_ID : undefined,
          },
        });

        scheduledJobNotifIdRef.current = id;
        setScheduledJobNotifId(id);
        return id;
      } catch (err) {
        const message =
          err instanceof Error
            ? err.message
            : "Gagal menjadwalkan notifikasi pekerjaan selesai.";
        console.log("[Job Finished Notification Error]:", message);
        return null;
      }
    },
    [ensureAndroidChannels, ensureNotificationPermission],
  );

  /**
   * Function 4: Batalkan notifikasi pekerjaan selesai yang sedang berjalan
   */
  const cancelJobFinishedNotification = useCallback(async () => {
    try {
      if (scheduledJobNotifIdRef.current) {
        await Notifications.cancelScheduledNotificationAsync(
          scheduledJobNotifIdRef.current,
        );
      }
    } finally {
      scheduledJobNotifIdRef.current = null;
      setScheduledJobNotifId(null);
    }
  }, []);

  const scheduleHomeReminder = useCallback(async (params: {
    bookingId: string;
    date: Date;
    demo?: boolean;
  }): Promise<string | null> => {
    try {
      if (params.date.getTime() <= Date.now()) return null;
      await ensureAndroidChannels();
      if (!(await ensureNotificationPermission())) return null;

      return await Notifications.scheduleNotificationAsync({
        content: {
          title: params.demo ? "Uji pengingat SapuJagat" : "Pengingat kebersihan rumah",
          body: params.demo ? "Pengingat terjadwal berhasil diuji." : "Periksa status jadwal layanan rumah Anda.",
          data: { type: "home_reminder", bookingId: params.bookingId },
          sound: true,
        },
        trigger: {
          type: Notifications.SchedulableTriggerInputTypes.DATE,
          date: params.date,
          channelId: Platform.OS === "android" ? DEFAULT_CHANNEL_ID : undefined,
        },
      });
    } catch {
      return null;
    }
  }, [ensureAndroidChannels, ensureNotificationPermission]);

  return {
    expoPushToken,
    lastNotification,
    lastResponse,
    scheduledJobNotifId,
    sendInstantLocalNotification,
    setupExpoPushNotification,
    scheduleJobFinishedNotification,
    cancelJobFinishedNotification,
    scheduleHomeReminder,
  };
}
