import { useHomeBooking, type HomeDraft } from "@/context/HomeBookingContext";
import { ThemeContext } from "@/context/ThemeContext";
import { addBookingToCalendar } from "@/hooks/useDeviceAccess";
import { useNotificationLogic } from "@/hooks/useNotificationLogic";
import { createHomeBooking, BookingScheduleConflictError } from "@/services/homeBookingService";
import { bs } from "@/styles/homeBooking";
import { homeTheme } from "@/styles/homeDashboard";
import { useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useContext, useRef, useState } from "react";
import { ActivityIndicator, Modal, Alert, Pressable, ScrollView, Text, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function KonfirmasiPenyewaanPage() {
  const router = useRouter();
  const { draft, setDraft } = useHomeBooking();
  const { isDarkMode } = useContext(ThemeContext);
  const t = homeTheme(isDarkMode);
  const { sendInstantLocalNotification, scheduleHomeReminder} = useNotificationLogic();
  const [receipt, setReceipt] = useState<{ bookingId: string; draft: HomeDraft } | null>(null);
  const [busy, setBusy] = useState(false);
  const [calendarSaved, setCalendarSaved] = useState(false);
  const [reminderSaved, setReminderSaved] = useState(false);
  const [deviceBusy, setDeviceBusy] = useState(false);
  const lock = useRef(false);
  const deviceLock = useRef(false);
  const current = receipt?.draft ?? draft;
  const [bookingError, setBookingError] = useState<
    "conflict" | "general" | null
  >(null);

  async function confirm() {
    if (lock.current || !draft || receipt) return;
    lock.current = true; setBusy(true);
    try {
      const result = await createHomeBooking(draft);
      setReceipt({ bookingId: result.bookingId, draft });
      setDraft(null);
      // Booking berhasil disimpan terlebih dahulu; kegagalan notif tidak menghapus booking.
      await sendInstantLocalNotification({
        title: "Permintaan kebersihan berhasil dikirim",
        body: "Pesanan menunggu konfirmasi cleaner.",
        data: { type: "booking_created", bookingId: result.bookingId },
      });
    } catch (err) {
      setBookingError(
        err instanceof BookingScheduleConflictError
          ? "conflict"
          : "general"
      );
    } finally {
      lock.current = false;
      setBusy(false);
    }
  }
  async function deviceAction(action: "calendar" | "reminder") {
    if (!receipt || deviceLock.current) return;

    deviceLock.current = true;
    setDeviceBusy(true);

    try {
      if (action === "calendar") {
        const saved = await addBookingToCalendar({
          cleanerName: receipt.draft.cleanerName,
          address: receipt.draft.address,
          startDate: new Date(receipt.draft.scheduledAt),
          durationMinutes: receipt.draft.duration,
        });

        setCalendarSaved(saved);

        Alert.alert(
          saved ? "Jadwal ditambahkan" : "Kalender tidak tersedia",
          saved
            ? "Periksa kalender perangkat."
            : "Periksa izin kalender."
        );
      } else {
        const date = new Date(
          new Date(receipt.draft.scheduledAt).getTime()
          - 15 * 60_000
        );

        const id = await scheduleHomeReminder({
          bookingId: receipt.bookingId,
          date,
        });

        if (id) setReminderSaved(true);

        Alert.alert(
          id
            ? "Pengingat dijadwalkan"
            : "Pengingat belum terjadwal",
          id
            ? "Pengingat akan muncul 15 menit sebelum jadwal."
            : "Periksa izin notifikasi atau waktu jadwal."
        );
      }
    } finally {
      deviceLock.current = false;
      setDeviceBusy(false);
    }
  }

  function goHome() { router.dismissTo("/dashboard"); }

  return (
    <SafeAreaView style={[bs.page, { backgroundColor: t.bg }]}>
      <View style={bs.header}>
        <Pressable accessibilityLabel="Kembali" disabled={busy} onPress={receipt ? goHome : () => router.back()} style={[bs.back, { borderColor: t.border, backgroundColor: t.card }]}>
          <SymbolView name={{ android: "arrow_back", web: "arrow_back", ios: "arrow.left" }} tintColor={t.green} size={23} />
        </Pressable>
        <Text style={[bs.heading, { color: t.text }]}>{receipt ? "Pesanan tersimpan" : "Tinjau pemesanan"}</Text>
      </View>
      {!current ? <View style={bs.center}>
        <Text style={{ color: t.muted }}>Belum ada detail pemesanan.</Text>
        <Pressable onPress={goHome} style={[bs.action, { backgroundColor: t.hero }]}><Text style={bs.actionText}>Kembali ke beranda</Text></Pressable>
      </View> : <>
        <ScrollView contentContainerStyle={bs.scroll}>
          <View style={[bs.hero, { backgroundColor: t.hero }]}>
            <SymbolView name={receipt ? { android: "check_circle", web: "check_circle", ios: "checkmark.circle" } : { android: "home", web: "home", ios: "house" }} tintColor="#FFFFFF" size={40} />
            <Text style={{ color: "#FFFFFF", fontSize: 24, fontWeight: "800" }}>{receipt ? "Permintaan terkirim!" : current.serviceName}</Text>
            <Text style={{ color: "#D8F1E2" }}>{receipt ? "Menunggu cleaner menerima permintaan." : "Pastikan detail hunian dan jadwal sudah benar."}</Text>
          </View>
          <View style={[bs.card, { backgroundColor: t.card, borderColor: t.border }]}>
            <Text style={[bs.title, { color: t.text }]}>Ringkasan layanan</Text>
            {[["Layanan", current.serviceName], ["Cleaner", current.cleanerName], ["Jenis hunian", current.dwelling], ["Area", current.area], ["Alamat rumah", current.address], ["Jadwal", new Date(current.scheduledAt).toLocaleString("id-ID")], ["Durasi", current.duration + " menit"], ["Catatan", current.notes || "-"]].map(([label, value]) =>
              <View key={label} style={{ gap: 3 }}><Text style={[bs.muted, { color: t.muted }]}>{label}</Text><Text style={[bs.label, { color: t.text }]}>{value}</Text></View>
            )}
            <Text style={[bs.price, { color: t.green }]}>Rp {current.price.toLocaleString("id-ID")}</Text>
          </View>
          {receipt && <View style={[bs.card, { backgroundColor: t.card, borderColor: t.border }]}>
            <Text style={[bs.title, { color: t.text }]}>Pengingat & jadwal</Text>
            <Pressable disabled={deviceBusy || calendarSaved} onPress={() => deviceAction("calendar")} style={[bs.action, { backgroundColor: t.soft }]}><Text style={{ color: t.green, fontWeight: "700" }}>{calendarSaved ? "Tersimpan di kalender" : "Tambahkan ke kalender"}</Text></Pressable>
            <Pressable disabled={deviceBusy || reminderSaved} onPress={() => deviceAction("reminder")} style={[bs.action, { backgroundColor: t.soft }]}><Text style={{ color: t.green, fontWeight: "700" }}>{reminderSaved ? "Pengingat dijadwalkan" : "Ingatkan 15 menit sebelum jadwal"}</Text></Pressable>
            <Text style={[bs.muted, { color: t.muted }]}>Jadwal masih menunggu persetujuan petugas.</Text>
          </View>}
        </ScrollView>
        <View style={[bs.bottom, { backgroundColor: t.card, borderColor: t.border }]}>
          <Pressable onPress={receipt ? goHome : confirm} disabled={busy} style={[bs.action, { backgroundColor: t.hero, opacity: busy ? 0.6 : 1 }]}>
            {busy ? <ActivityIndicator color="#FFFFFF" /> : <Text style={bs.actionText}>{receipt ? "Kembali ke beranda" : "Konfirmasi pesanan"}</Text>}
          </Pressable>
        </View>
      </>}
      <Modal
        visible={bookingError !== null}
        transparent
        animationType="fade"
        statusBarTranslucent
        onRequestClose={() => setBookingError(null)}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(15, 35, 27, 0.55)",
            justifyContent: "center",
            alignItems: "center",
            padding: 24,
          }}
        >
          <View
            style={{
              width: "100%",
              maxWidth: 400,
              backgroundColor: t.card,
              borderRadius: 26,
              borderWidth: 1,
              borderColor: t.border,
              padding: 24,
              gap: 16,
              alignItems: "center",
            }}
          >
            {/* Ikon peringatan */}
            <View
              style={{
                width: 64,
                height: 64,
                borderRadius: 32,
                backgroundColor: t.amberBg,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Text
                style={{
                  color: t.amber,
                  fontSize: 32,
                  fontWeight: "800",
                }}
              >
                !
              </Text>
            </View>

            {/* Judul modal */}
            <Text
              style={{
                fontSize: 21,
                fontWeight: "800",
                color: t.text,
                textAlign: "center",
              }}
            >
              {bookingError === "conflict"
                ? "Jadwal tidak tersedia"
                : "Pemesanan belum berhasil"}
            </Text>

            {/* Deskripsi */}
            <Text
              style={{
                fontSize: 14,
                lineHeight: 22,
                color: t.muted,
                textAlign: "center",
              }}
            >
              {bookingError === "conflict"
                ? "Cleaner sudah memiliki pesanan lain pada waktu yang dipilih. Silakan pilih tanggal atau jam lain."
                : "Pemesanan belum dapat dikonfirmasi. Periksa riwayat pesanan sebelum mencoba kembali."}
            </Text>

            {/* Tombol aksi */}
            <View
              style={{
                flexDirection: "row",
                width: "100%",
                gap: 10,
                marginTop: 4,
              }}
            >
              <Pressable
                onPress={() => setBookingError(null)}
                style={[
                  bs.action,
                  {
                    flex: 1,
                    backgroundColor: t.soft,
                  },
                ]}
              >
                <Text
                  style={[
                    bs.actionText,
                    { color: t.green },
                  ]}
                >
                  Tutup
                </Text>
              </Pressable>

              {bookingError === "conflict" && (
                <Pressable
                  onPress={() => {
                    setBookingError(null);
                    router.back();
                  }}
                  style={[
                    bs.action,
                    {
                      flex: 1,
                      backgroundColor: t.hero,
                    },
                  ]}
                >
                  <Text style={bs.actionText}>
                    Ubah jadwal
                  </Text>
                </Pressable>
              )}
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
