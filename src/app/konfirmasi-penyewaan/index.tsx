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

export default function KonfirmasiPenyewaanPage() {
  const { isDarkMode } = useContext(ThemeContext);
  const router = useRouter();
  const params = useLocalSearchParams();
  const theme = getDashboardTheme(isDarkMode);

  // Hook notifikasi lokal dari logic sebelumnya
  const { sendInstantLocalNotification } = useNotificationLogic();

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

  // Tombol muat ulang alamat GPS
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

  // Handler ubah tanggal sewa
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

  // Konfirmasi penyewaan: hanya memanggil notifikasi lokal instan + Alert
  const handleConfirmBooking = async () => {
    if (!isAvailable || submitting) return;

    setSubmitting(true);
    try {
      const displayAddress = address || "Alamat belum tersedia";

      const notifSent = await sendInstantLocalNotification({
        title: "Penyewaan Dikonfirmasi!",
        body: `${cleanerName} dijadwalkan pada ${formattedDate} di ${displayAddress}.`,
        data: {
          type: "booking_confirmed",
          cleanerId,
          serviceId,
          scheduledAt: selectedDate.toISOString(),
        },
      });

      Alert.alert(
        "Penyewaan Dikonfirmasi!",
        `Cleaner: ${cleanerName}\n` +
          `Layanan: ${serviceName}\n` +
          `Tanggal: ${formattedDate}\n` +
          `Alamat: ${displayAddress}\n` +
          `Total Biaya: Rp ${servicePrice.toLocaleString("id-ID")}\n\n` +
          (notifSent
            ? "Notifikasi lokal telah dikirim."
            : "Notifikasi lokal gagal dikirim (pastikan izin notifikasi aktif)."),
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
            disabled={!isAvailable}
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
          disabled={!isAvailable || submitting}
          style={[
            cleanerInfoStyles.confirmButton,
            (!isAvailable || submitting) &&
              cleanerInfoStyles.confirmButtonDisabled,
          ]}
          activeOpacity={0.8}
        >
          {submitting ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={cleanerInfoStyles.confirmButtonText}>
              {isAvailable ? "Konfirmasi Penyewaan" : "Tidak Tersedia"}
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
  helperText: {
    fontSize: 12,
    marginTop: 8,
  },
});
