import DateTimePicker, {
    DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useContext, useEffect, useState } from "react";
import {
    ActivityIndicator,
    Alert,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { ThemeContext } from "../../context/ThemeContext";
import { getCurrentAddress } from "../../hooks/useDeviceAccess";
import { useNotificationLogic } from "../../hooks/useNotificationLogic";
import { cleanerInfoStyles, getDashboardTheme } from "../../styles/styling";

type JobStatus = "idle" | "running" | "completed";

const SIMULATION_PRESETS = [
  { label: "10 dtk", seconds: 10 },
  { label: "30 dtk", seconds: 30 },
  { label: "1 mnt", seconds: 60 },
  { label: "5 mnt", seconds: 300 },
];

function formatCountdown(totalSeconds: number): string {
  const mins = Math.floor(totalSeconds / 60);
  const secs = totalSeconds % 60;
  return `${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
}

export default function KonfirmasiPenyewaanPage() {
  const { isDarkMode } = useContext(ThemeContext);
  const router = useRouter();
  const params = useLocalSearchParams();
  const theme = getDashboardTheme(isDarkMode);

  const {
    sendInstantLocalNotification,
    setupExpoPushNotification,
    scheduleJobFinishedNotification,
    cancelJobFinishedNotification,
  } = useNotificationLogic();

  // Data cleaner & layanan dari parameter navigasi
  const cleanerId = String(params.cleanerId || "");
  const cleanerName = String(params.cleanerName || "Mitra Cleaner");
  const cleanerBio = params.cleanerBio
    ? String(params.cleanerBio)
    : "Mitra kebersihan profesional terverifikasi.";
  const rating = Number(params.rating || 5.0);
  const isAvailable = params.isAvailable === "true";

  const serviceId = String(params.serviceId || "");
  const serviceName = String(
    params.serviceName || "Layanan Kebersihan Standar",
  );
  const servicePrice = Number(params.servicePrice || 50000);
  const durationMinutes = Number(params.durationMinutes || 60);

  // Tanggal awal diambil dari parameter sewa-cleaner jika ada
  const getInitialDate = () => {
    if (params.scheduledAt) {
      const parsed = new Date(String(params.scheduledAt));
      if (!Number.isNaN(parsed.getTime())) {
        return parsed;
      }
    }
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(8, 0, 0, 0);
    return tomorrow;
  };

  const [selectedDate, setSelectedDate] = useState<Date>(getInitialDate());
  const [showDatePicker, setShowDatePicker] = useState<boolean>(false);

  const [address, setAddress] = useState<string>(
    params.address ? String(params.address) : "",
  );
  const [loadingAddress, setLoadingAddress] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState<boolean>(false);

  // State simulasi durasi pekerjaan & status countdown
  const [simulationSecondsInput, setSimulationSecondsInput] =
    useState<string>("10");
  const [jobStatus, setJobStatus] = useState<JobStatus>("idle");
  const [jobEndTime, setJobEndTime] = useState<number | null>(null);
  const [remainingSeconds, setRemainingSeconds] = useState<number>(0);

  // Ambil Expo Push Token hanya ke console.log (tidak ditampilkan di UI)
  useEffect(() => {
    setupExpoPushNotification();
  }, [setupExpoPushNotification]);

  // Countdown simulasi pekerjaan (berbasis timestamp agar tetap akurat setelah kembali dari background)
  useEffect(() => {
    if (jobStatus !== "running" || !jobEndTime) {
      return;
    }

    const updateCountdown = () => {
      const diff = Math.max(0, Math.ceil((jobEndTime - Date.now()) / 1000));
      setRemainingSeconds(diff);

      if (diff === 0) {
        setJobStatus("completed");
        setJobEndTime(null);
      }
    };

    updateCountdown();
    const interval = setInterval(updateCountdown, 500);
    return () => clearInterval(interval);
  }, [jobStatus, jobEndTime]);

  // Ambil alamat GPS pengguna saat halaman dibuka (jika belum dikirim lewat params)
  useEffect(() => {
    let isMounted = true;

    if (!params.address) {
      setLoadingAddress(true);
      getCurrentAddress()
        .then((currentAddress) => {
          if (isMounted) {
            setAddress(currentAddress ?? "Alamat tidak dapat ditemukan");
          }
        })
        .catch(() => {
          if (isMounted) {
            setAddress("Gagal mengambil alamat saat ini");
          }
        })
        .finally(() => {
          if (isMounted) {
            setLoadingAddress(false);
          }
        });
    }

    return () => {
      isMounted = false;
    };
  }, [params.address]);

  const handleRefreshAddress = useCallback(async () => {
    setLoadingAddress(true);
    try {
      const currentAddress = await getCurrentAddress();
      setAddress(currentAddress ?? "Alamat tidak dapat ditemukan");
    } catch {
      setAddress("Gagal mengambil alamat saat ini");
    } finally {
      setLoadingAddress(false);
    }
  }, []);

  const handleDateChange = (event: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === "android") {
      setShowDatePicker(false);
    }
    if (event.type === "set" && date) {
      const updated = new Date(date);
      updated.setHours(
        selectedDate.getHours(),
        selectedDate.getMinutes(),
        0,
        0,
      );
      setSelectedDate(updated);
    }
  };

  const formattedDate = selectedDate.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  // Batalkan simulasi pekerjaan yang sedang berlangsung
  const handleCancelSimulation = async () => {
    await cancelJobFinishedNotification();
    setJobStatus("idle");
    setJobEndTime(null);
    setRemainingSeconds(0);
    Alert.alert("Simulasi Dibatalkan", "Timer pekerjaan telah dihentikan.");
  };

  // Konfirmasi penyewaan:
  // 1. Notifikasi lokal instan (pekerjaan dimulai)
  // 2. Mulai timer simulasi pekerjaan & jadwalkan notif lokal saat selesai
  // 3. Tampilkan Alert konfirmasi
  const handleConfirmBooking = async () => {
    if (!isAvailable || submitting || jobStatus === "running") return;

    const parsedSeconds = Number(simulationSecondsInput.trim());
    if (!Number.isFinite(parsedSeconds) || parsedSeconds < 1) {
      Alert.alert(
        "Durasi Tidak Valid",
        "Masukkan durasi simulasi pekerjaan minimal 1 detik.",
      );
      return;
    }

    const safeSeconds = Math.floor(parsedSeconds);
    setSubmitting(true);

    try {
      const displayAddress = address || "Alamat belum tersedia";

      // 1. Notifikasi lokal instan: konfirmasi & pekerjaan dimulai
      const startNotifSent = await sendInstantLocalNotification({
        title: "Penyewaan Dikonfirmasi & Pekerjaan Dimulai!",
        body: `${cleanerName} mulai mengerjakan ${serviceName} di ${displayAddress} (${formattedDate}).`,
        data: {
          type: "job_started",
          cleanerId,
          cleanerName,
          serviceId,
          scheduledAt: selectedDate.toISOString(),
        },
      });

      // 2. Jadwalkan notifikasi selesai setelah timer habis (lewati jika izin notif ditolak)
      const finishNotifId = startNotifSent
        ? await scheduleJobFinishedNotification({
            seconds: safeSeconds,
            cleanerName,
            serviceName,
            data: {
              cleanerId,
              serviceId,
              scheduledAt: selectedDate.toISOString(),
            },
          })
        : null;

      // 3. Mulai countdown simulasi pekerjaan
      setRemainingSeconds(safeSeconds);
      setJobEndTime(Date.now() + safeSeconds * 1000);
      setJobStatus("running");

      // 4. Tampilkan Alert ringkasan
      Alert.alert(
        "Penyewaan Dikonfirmasi!",
        `Cleaner: ${cleanerName}\n` +
          `Layanan: ${serviceName}\n` +
          `Tanggal: ${formattedDate}\n` +
          `Alamat: ${displayAddress}\n` +
          `Total Biaya: Rp ${servicePrice.toLocaleString("id-ID")}\n` +
          `Simulasi Pekerjaan: ${safeSeconds} detik\n\n` +
          (startNotifSent && finishNotifId
            ? `Pekerjaan dimulai! Notifikasi selesai oleh ${cleanerName} akan muncul saat timer habis.`
            : "Timer simulasi dimulai, namun notifikasi gagal dijadwalkan (pastikan izin notifikasi aktif)."),
        [{ text: "OK" }],
      );
    } catch (err: any) {
      Alert.alert(
        "Gagal Konfirmasi",
        err?.message || "Terjadi kesalahan saat memproses konfirmasi.",
      );
    } finally {
      setSubmitting(false);
    }
  };

  const isRunning = jobStatus === "running";

  return (
    <SafeAreaView
      style={[cleanerInfoStyles.container, { backgroundColor: theme.bg }]}
    >
      <ScrollView contentContainerStyle={cleanerInfoStyles.scrollContent}>
        {/* Header & Tombol Kembali */}
        <View style={cleanerInfoStyles.headerRow}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={[
              cleanerInfoStyles.backButton,
              { backgroundColor: theme.cardBg, borderColor: theme.border },
            ]}
          >
            <Text
              style={[
                cleanerInfoStyles.backButtonText,
                { color: theme.textPrimary },
              ]}
            >
              ← Kembali
            </Text>
          </TouchableOpacity>
          <Text
            style={[cleanerInfoStyles.pageTitle, { color: theme.textPrimary }]}
          >
            Konfirmasi Sewa
          </Text>
        </View>

        {/* Kartu Informasi Cleaner */}
        <View
          style={[
            cleanerInfoStyles.sectionCard,
            { backgroundColor: theme.cardBg, borderColor: theme.border },
          ]}
        >
          <Text
            style={[
              cleanerInfoStyles.sectionTitle,
              { color: theme.textPrimary },
            ]}
          >
            Informasi Cleaner
          </Text>

          <View style={localStyles.cleanerRow}>
            <View
              style={[cleanerInfoStyles.avatarCircle, localStyles.smallAvatar]}
            >
              <Text
                style={[
                  cleanerInfoStyles.avatarText,
                  localStyles.smallAvatarText,
                ]}
              >
                {cleanerName.charAt(0).toUpperCase()}
              </Text>
            </View>

            <View style={localStyles.cleanerInfoCol}>
              <Text
                style={[
                  localStyles.cleanerNameCompact,
                  { color: theme.textPrimary },
                ]}
              >
                {cleanerName}
              </Text>
              <Text
                style={[
                  localStyles.cleanerBioCompact,
                  { color: theme.textSecondary },
                ]}
                numberOfLines={2}
              >
                {cleanerBio}
              </Text>

              <View style={localStyles.metaRow}>
                <Text
                  style={[localStyles.ratingText, { color: theme.textPrimary }]}
                >
                  {rating.toFixed(1)} ⭐
                </Text>
                <View
                  style={[
                    cleanerInfoStyles.statusBadge,
                    localStyles.inlineBadge,
                    { backgroundColor: isAvailable ? "#F0FFF4" : "#FFF5F5" },
                  ]}
                >
                  <Text
                    style={[
                      cleanerInfoStyles.statusText,
                      localStyles.inlineBadgeText,
                      { color: isAvailable ? "#38A169" : "#E53E3E" },
                    ]}
                  >
                    {isAvailable ? "Tersedia" : "Bertugas"}
                  </Text>
                </View>
              </View>
            </View>
          </View>
        </View>

        {/* Kartu Alamat User Sekarang */}
        <View
          style={[
            cleanerInfoStyles.sectionCard,
            { backgroundColor: theme.cardBg, borderColor: theme.border },
          ]}
        >
          <View style={localStyles.sectionHeaderRow}>
            <Text
              style={[
                cleanerInfoStyles.sectionTitle,
                localStyles.noMarginBottom,
                { color: theme.textPrimary },
              ]}
            >
              Alamat Saat Ini
            </Text>
            <TouchableOpacity
              onPress={handleRefreshAddress}
              disabled={loadingAddress}
              activeOpacity={0.7}
            >
              <Text style={localStyles.refreshText}>
                {loadingAddress ? "Memuat..." : "Muat Ulang"}
              </Text>
            </TouchableOpacity>
          </View>

          <View
            style={[
              localStyles.addressBox,
              { backgroundColor: theme.bg, borderColor: theme.border },
            ]}
          >
            {loadingAddress ? (
              <View style={localStyles.loadingRow}>
                <ActivityIndicator size="small" color="#007AFF" />
                <Text
                  style={[
                    localStyles.addressText,
                    { color: theme.textSecondary },
                  ]}
                >
                  Mencari lokasi GPS kamu...
                </Text>
              </View>
            ) : (
              <Text
                style={[localStyles.addressText, { color: theme.textPrimary }]}
              >
                {address || "Alamat belum tersedia"}
              </Text>
            )}
          </View>
        </View>

        {/* Kartu Rincian Biaya */}
        <View
          style={[
            cleanerInfoStyles.sectionCard,
            { backgroundColor: theme.cardBg, borderColor: theme.border },
          ]}
        >
          <Text
            style={[
              cleanerInfoStyles.sectionTitle,
              { color: theme.textPrimary },
            ]}
          >
            Rincian Biaya
          </Text>

          <View style={cleanerInfoStyles.detailRow}>
            <Text
              style={[
                cleanerInfoStyles.detailLabel,
                { color: theme.textSecondary },
              ]}
            >
              Jenis Layanan
            </Text>
            <Text
              style={[
                cleanerInfoStyles.detailValue,
                { color: theme.textPrimary },
              ]}
            >
              {serviceName}
            </Text>
          </View>

          <View style={cleanerInfoStyles.divider} />

          <View style={cleanerInfoStyles.detailRow}>
            <Text
              style={[
                cleanerInfoStyles.detailLabel,
                { color: theme.textSecondary },
              ]}
            >
              Estimasi Durasi
            </Text>
            <Text
              style={[
                cleanerInfoStyles.detailValue,
                { color: theme.textPrimary },
              ]}
            >
              {durationMinutes} Menit
            </Text>
          </View>

          <View style={cleanerInfoStyles.divider} />

          <View style={cleanerInfoStyles.detailRow}>
            <Text
              style={[
                cleanerInfoStyles.detailLabel,
                { color: theme.textSecondary },
              ]}
            >
              Total Biaya
            </Text>
            <Text style={cleanerInfoStyles.priceHighlight}>
              Rp {servicePrice.toLocaleString("id-ID")}
            </Text>
          </View>
        </View>

        {/* Kartu Konfirmasi & Ubah Tanggal */}
        <View
          style={[
            cleanerInfoStyles.sectionCard,
            { backgroundColor: theme.cardBg, borderColor: theme.border },
          ]}
        >
          <Text
            style={[
              cleanerInfoStyles.sectionTitle,
              { color: theme.textPrimary },
            ]}
          >
            Konfirmasi Tanggal
          </Text>

          <TouchableOpacity
            onPress={() => setShowDatePicker((prev) => !prev)}
            disabled={!isAvailable || isRunning}
            style={[
              cleanerInfoStyles.datePickerButton,
              { backgroundColor: theme.bg, borderColor: theme.border },
            ]}
            activeOpacity={0.8}
          >
            <Text
              style={[
                cleanerInfoStyles.datePickerLabel,
                { color: theme.textSecondary },
              ]}
            >
              Tanggal Sewa
            </Text>
            <Text style={cleanerInfoStyles.datePickerValue}>
              {formattedDate} ▾
            </Text>
          </TouchableOpacity>

          <Text
            style={[localStyles.helperText, { color: theme.textSecondary }]}
          >
            Ketuk tanggal di atas jika ingin mengubah jadwal penyewaan.
          </Text>

          {showDatePicker && (
            <DateTimePicker
              value={selectedDate}
              mode="date"
              display={Platform.OS === "ios" ? "spinner" : "default"}
              minimumDate={new Date()}
              onChange={handleDateChange}
            />
          )}
        </View>

        {/* Tombol Konfirmasi Penyewaan */}
        <TouchableOpacity
          onPress={handleConfirmBooking}
          disabled={!isAvailable || submitting || isRunning}
          style={[
            cleanerInfoStyles.confirmButton,
            (!isAvailable || submitting || isRunning) &&
              cleanerInfoStyles.confirmButtonDisabled,
          ]}
          activeOpacity={0.8}
        >
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={cleanerInfoStyles.confirmButtonText}>
              {!isAvailable
                ? "Tidak Tersedia"
                : isRunning
                  ? `Sedang Dikerjakan (${formatCountdown(remainingSeconds)})`
                  : jobStatus === "completed"
                    ? "Konfirmasi Penyewaan Lagi"
                    : "Konfirmasi Penyewaan"}
            </Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}

const localStyles = StyleSheet.create({
  cleanerRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  smallAvatar: {
    width: 56,
    height: 56,
    borderRadius: 28,
    marginBottom: 0,
  },
  smallAvatarText: {
    fontSize: 22,
  },
  cleanerInfoCol: {
    flex: 1,
    gap: 4,
  },
  cleanerNameCompact: {
    fontSize: 17,
    fontWeight: "700",
  },
  cleanerBioCompact: {
    fontSize: 13,
    lineHeight: 18,
  },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginTop: 4,
  },
  ratingText: {
    fontSize: 13,
    fontWeight: "600",
  },
  inlineBadge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    marginTop: 0,
  },
  inlineBadgeText: {
    fontSize: 12,
  },
  sectionHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  noMarginBottom: {
    marginBottom: 0,
  },
  refreshText: {
    fontSize: 13,
    fontWeight: "600",
    color: "#007AFF",
  },
  addressBox: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 12,
  },
  loadingRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  addressText: {
    fontSize: 14,
    lineHeight: 20,
    flexShrink: 1,
  },
  presetRow: {
    flexDirection: "row",
    gap: 8,
    marginBottom: 10,
  },
  presetButton: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    paddingVertical: 8,
    alignItems: "center",
  },
  presetText: {
    fontSize: 13,
    fontWeight: "600",
  },
  durationInputRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    marginBottom: 12,
  },
  durationInput: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
  },
  unitLabel: {
    fontSize: 14,
    fontWeight: "500",
  },
  statusBox: {
    borderWidth: 1,
    borderRadius: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    marginBottom: 10,
  },
  statusInfoCol: {
    flex: 1,
    gap: 2,
  },
  statusBoxTitle: {
    fontSize: 14,
    fontWeight: "700",
  },
  statusBoxSubtitle: {
    fontSize: 13,
    lineHeight: 18,
  },
  countdownValue: {
    fontSize: 20,
    fontWeight: "700",
  },
  cancelButton: {
    backgroundColor: "#E53E3E",
    borderRadius: 10,
    paddingVertical: 11,
    alignItems: "center",
    marginBottom: 4,
  },
  cancelButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700",
  },
  helperText: {
    fontSize: 12,
    marginTop: 8,
    lineHeight: 17,
  },
});
