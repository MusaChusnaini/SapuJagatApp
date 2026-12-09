import DateTimePicker, {
  DateTimePickerEvent,
} from "@react-native-community/datetimepicker";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useContext, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Platform,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { supabase } from "../../../lib/supabase";
import { ThemeContext } from "../../context/ThemeContext";
import {
  addBookingToCalendar,
  getCurrentAddress,
} from "../../hooks/useDeviceAccess";
import { cleanerInfoStyles, getDashboardTheme } from "../../styles/styling";

export default function CleanerInfoPage() {
  const { isDarkMode } = useContext(ThemeContext);
  const router = useRouter();
  const params = useLocalSearchParams();

  // Ambil data parameter yang dikirim dari Dashboard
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

  // State Tanggal Sewa (Default: besok pukul 08:00 pagi)
  const getDefaultDate = () => {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    tomorrow.setHours(8, 0, 0, 0);
    return tomorrow;
  };

  const [selectedDate, setSelectedDate] = useState<Date>(getDefaultDate());
  const [showDatePicker, setShowDatePicker] = useState<boolean>(false);
  const [submitting, setSubmitting] = useState(false);

  const theme = getDashboardTheme(isDarkMode);

  // Handler perubahan tanggal dari DateTimePicker
  const handleDateChange = (event: DateTimePickerEvent, date?: Date) => {
    if (Platform.OS === "android") {
      setShowDatePicker(false);
    }
    if (event.type === "set" && date) {
      // Pertahankan jam jadwal pada tanggal yang dipilih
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

  // Format tanggal agar mudah dibaca pengguna
  const formattedDate = selectedDate.toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  // Eksekusi Sewa Cleaner dari halaman Info
  const handleConfirmBooking = async () => {
    if (!isAvailable || submitting) return;

    if (!serviceId) {
      Alert.alert(
        "Layanan Belum Tersedia",
        "Data layanan tidak ditemukan. Pastikan tabel 'services' memiliki minimal 1 data aktif.",
      );
      return;
    }

    setSubmitting(true);
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        Alert.alert("Sesi Habis", "Silakan login kembali.");
        router.replace("/");
        return;
      }

      // 1. Ambil alamat GPS saat ini
      const address = (await getCurrentAddress()) ?? "Alamat tidak diketahui";

      // 2. Simpan pesanan ke tabel bookings menggunakan tanggal yang dipilih
      const { error } = await supabase.from("bookings").insert([
        {
          user_id: user.id,
          service_id: serviceId,
          cleaner_id: cleanerId,
          scheduled_at: selectedDate.toISOString(),
          address,
          notes: `Pemesanan ${cleanerName} untuk tanggal ${formattedDate}`,
          total_price: servicePrice,
          status: "pending",
        },
      ]);

      if (error) throw error;

      // 3. Tambahkan jadwal ke kalender perangkat pada tanggal yang dipilih
      const savedToCalendar = await addBookingToCalendar({
        cleanerName,
        address,
        startDate: selectedDate,
      });

      Alert.alert(
        "Pemesanan Berhasil!",
        `Cleaner: ${cleanerName}\nTanggal: ${formattedDate}\nBiaya: Rp ${servicePrice.toLocaleString("id-ID")}\nAlamat: ${address}\n` +
          (savedToCalendar
            ? "Jadwal telah ditambahkan ke kalender."
            : "Jadwal tidak ditambahkan ke kalender."),
        [
          {
            text: "Kembali ke Dashboard",
            onPress: () => router.back(),
          },
        ],
      );
    } catch (err: any) {
      Alert.alert("Gagal Menyewa", err.message || "Terjadi kesalahan sistem.");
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
            Informasi Cleaner
          </Text>
        </View>

        {/* Kartu Profil Cleaner */}
        <View
          style={[
            cleanerInfoStyles.profileCard,
            { backgroundColor: theme.cardBg, borderColor: theme.border },
          ]}
        >
          <View style={cleanerInfoStyles.avatarCircle}>
            <Text style={cleanerInfoStyles.avatarText}>
              {cleanerName.charAt(0).toUpperCase()}
            </Text>
          </View>

          <Text
            style={[
              cleanerInfoStyles.cleanerName,
              { color: theme.textPrimary },
            ]}
          >
            {cleanerName}
          </Text>

          <Text
            style={[cleanerInfoStyles.bioText, { color: theme.textSecondary }]}
          >
            {cleanerBio}
          </Text>

          <View
            style={[
              cleanerInfoStyles.statusBadge,
              { backgroundColor: isAvailable ? "#F0FFF4" : "#FFF5F5" },
            ]}
          >
            <Text
              style={[
                cleanerInfoStyles.statusText,
                { color: isAvailable ? "#38A169" : "#E53E3E" },
              ]}
            >
              {isAvailable ? "Tersedia untuk Disewa" : "Sedang Bertugas"}
            </Text>
          </View>
        </View>

        {/* Kartu Rincian Rating & Biaya */}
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
            Rincian Penilaian & Biaya
          </Text>

          <View style={cleanerInfoStyles.detailRow}>
            <Text
              style={[
                cleanerInfoStyles.detailLabel,
                { color: theme.textSecondary },
              ]}
            >
              Rating Cleaner
            </Text>
            <Text
              style={[
                cleanerInfoStyles.detailValue,
                { color: theme.textPrimary },
              ]}
            >
              {rating.toFixed(1)} ⭐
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

        {/* Kartu Pilih Tanggal Sewa */}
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
            Jadwal Penyewaan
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

        {/* Tombol Konfirmasi Sewa */}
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
              {isAvailable ? "Konfirmasi & Sewa Sekarang" : "Tidak Tersedia"}
            </Text>
          )}
        </TouchableOpacity>
      </ScrollView>
    </SafeAreaView>
  );
}
