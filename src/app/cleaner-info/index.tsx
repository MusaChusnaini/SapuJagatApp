import DateTimePicker, { type DateTimePickerEvent } from "@react-native-community/datetimepicker";
import { useAuth } from "@/context/AuthContext";
import { useHomeBooking, type HomeDraft } from "@/context/HomeBookingContext";
import { ThemeContext } from "@/context/ThemeContext";
import { getCurrentAddress } from "@/hooks/useDeviceAccess";
import { getHomeOffer, validateHomeDraft, type HomeOffer } from "@/services/homeBookingService";
import { bs } from "@/styles/homeBooking";
import { homeTheme } from "@/styles/homeDashboard";
import { useLocalSearchParams, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useContext, useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, ScrollView, Text, TextInput, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const formatMoney = (value: number) => "Rp " + value.toLocaleString("id-ID");
const dwellingTypes = ["Rumah", "Apartemen", "Kos / Kontrakan"];
const areas = ["Seluruh hunian", "Ruang tamu", "Kamar tidur", "Dapur", "Kamar mandi", "Lainnya"];

function tomorrow() {
  const date = new Date();
  date.setDate(date.getDate() + 1);
  date.setHours(8, 0, 0, 0);
  return date;
}

export default function CleanerInfoPage() {
  const router = useRouter();
  const params = useLocalSearchParams<{ serviceId?: string; cleanerId?: string }>();
  const { session, profile } = useAuth();
  const { draft, setDraft } = useHomeBooking();
  const { isDarkMode } = useContext(ThemeContext);
  const t = homeTheme(isDarkMode);
  const serviceId = String(params.serviceId ?? "");
  const cleanerId = String(params.cleanerId ?? "");
  const previous = draft?.serviceId === serviceId && draft.cleanerId === cleanerId ? draft : null;

  const [offer, setOffer] = useState<HomeOffer | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [address, setAddress] = useState(previous?.address ?? "");
  const [dwelling, setDwelling] = useState(previous?.dwelling ?? "Rumah");
  const [area, setArea] = useState(previous?.area ?? "");
  const [notes, setNotes] = useState(previous?.notes ?? "");
  const [date, setDate] = useState(previous ? new Date(previous.scheduledAt) : tomorrow());
  const [picker, setPicker] = useState<"date" | "time" | null>(null);
  const [locating, setLocating] = useState(false);

  useEffect(() => {
    let active = true;
    setLoading(true); setError("");
    getHomeOffer(serviceId, cleanerId)
      .then((data) => { if (active) setOffer(data); })
      .catch((err) => { if (active) setError(err instanceof Error ? err.message : "Gagal memuat layanan."); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [serviceId, cleanerId, retry]);

  async function useGps() {
    setLocating(true);
    try {
      const result = await getCurrentAddress();
      if (result) setAddress(result);
      else Alert.alert("Lokasi tidak tersedia", "Isi alamat rumah secara manual.");
    } finally { setLocating(false); }
  }

  function selectDate(event: DateTimePickerEvent, result?: Date) {
    const mode = picker;
    setPicker(null);
    if (event.type !== "set" || !result) return;
    const next = new Date(date);
    if (mode === "date") next.setFullYear(result.getFullYear(), result.getMonth(), result.getDate());
    else next.setHours(result.getHours(), result.getMinutes(), 0, 0);
    setDate(next);
  }

  function review() {
    if (!offer || !session || profile?.role !== "customer") return;
    const next: HomeDraft = {
      userId: session.user.id, serviceId, cleanerId,
      serviceName: offer.service.name, cleanerName: offer.cleaner.name,
      price: offer.service.price, duration: offer.service.duration_minutes,
      address: address.trim(), dwelling, area: area.trim(), notes: notes.trim(),
      scheduledAt: date.toISOString(),
    };
    const validation = validateHomeDraft(next);
    if (validation) { Alert.alert("Lengkapi pemesanan", validation); return; }
    setDraft(next);
    router.push("/konfirmasi-penyewaan");
  }

  return (
    <SafeAreaView style={[bs.page, { backgroundColor: t.bg }]}>
      <View style={bs.header}>
        <Pressable accessibilityLabel="Kembali" onPress={() => router.back()} style={[bs.back, { borderColor: t.border, backgroundColor: t.card }]}>
          <SymbolView name={{ android: "arrow_back", web: "arrow_back", ios: "arrow.left" }} tintColor={t.green} size={23} />
        </Pressable>
        <View style={{ flex: 1 }}>
          <Text style={[bs.heading, { color: t.text }]}>Detail pemesanan</Text>
          <Text style={[bs.muted, { color: t.muted }]}>Atur kebutuhan kebersihan rumah</Text>
        </View>
      </View>

      {loading ? <View style={bs.center}><ActivityIndicator color={t.green} size="large" /></View> :
        error || !offer ? <View style={bs.center}>
          <Text style={{ color: t.red }}>{error || "Layanan tidak ditemukan."}</Text>
          <Pressable style={[bs.action, { backgroundColor: t.hero }]} onPress={() => setRetry((v) => v + 1)}><Text style={bs.actionText}>Coba lagi</Text></Pressable>
        </View> : <>
          <ScrollView contentContainerStyle={bs.scroll} keyboardShouldPersistTaps="handled">
            <View style={[bs.hero, { backgroundColor: t.hero }]}>
              <Text style={{ color: "#B9E8CB", fontWeight: "700" }}>HOME CLEANING</Text>
              <Text style={{ color: "#FFFFFF", fontSize: 23, fontWeight: "800" }}>{offer.service.name}</Text>
              <Text style={{ color: "#D8F1E2" }}>{offer.cleaner.name} · {offer.service.duration_minutes} menit</Text>
              <Text style={{ color: "#D8F1E2" }}>{offer.cleaner.rating == null ? "Belum dinilai" : "★ " + Number(offer.cleaner.rating).toFixed(1)}</Text>
              <Text style={[bs.price, { color: "#FFFFFF" }]}>{formatMoney(offer.service.price)}</Text>
            </View>
            <View style={[bs.card, { backgroundColor: t.card, borderColor: t.border }]}>
              <Text style={[bs.title, { color: t.text }]}>Lokasi hunian</Text>
              <Text style={[bs.label, { color: t.text }]}>Jenis hunian</Text>
              <View style={bs.wrap}>
                {dwellingTypes.map((item) => <Pressable key={item} onPress={() => setDwelling(item)} style={[bs.pill, { borderColor: dwelling === item ? t.green : t.border, backgroundColor: dwelling === item ? t.soft : t.card }]}>
                  <Text style={{ color: t.text }}>{item}</Text>
                </Pressable>)}
              </View>
              <Text style={[bs.label, { color: t.text }]}>Alamat lengkap rumah</Text>
              <TextInput value={address} onChangeText={setAddress} placeholder="Jalan, nomor rumah, blok, kelurahan..." placeholderTextColor={t.muted} multiline maxLength={500} style={[bs.input, bs.multiline, { borderColor: t.border, color: t.text }]} />
              <Pressable disabled={locating} onPress={useGps} style={[bs.action, { backgroundColor: t.soft }]}>
                <SymbolView name={{ android: "location_on", web: "location_on", ios: "mappin" }} tintColor={t.green} size={20} />
                <Text style={{ color: t.green, fontWeight: "700" }}>{locating ? "Mencari lokasi..." : "Gunakan lokasi saat ini"}</Text>
              </Pressable>
            </View>
            <View style={[bs.card, { backgroundColor: t.card, borderColor: t.border }]}>
              <Text style={[bs.title, { color: t.text }]}>Area kebersihan</Text>
              <View style={bs.wrap}>
                {areas.map((item) => <Pressable key={item} onPress={() => setArea(item)} style={[bs.pill, { borderColor: area === item ? t.green : t.border, backgroundColor: area === item ? t.soft : t.card }]}>
                  <Text style={{ color: t.text }}>{item}</Text>
                </Pressable>)}
              </View>
              <Text style={[bs.label, { color: t.text }]}>Catatan tambahan (opsional)</Text>
              <TextInput value={notes} onChangeText={setNotes} placeholder="Contoh: 2 kamar, fokus lantai, ada hewan peliharaan..." placeholderTextColor={t.muted} multiline maxLength={500} style={[bs.input, bs.multiline, { borderColor: t.border, color: t.text }]} />
            </View>
            <View style={[bs.card, { backgroundColor: t.card, borderColor: t.border }]}>
              <Text style={[bs.title, { color: t.text }]}>Jadwal kedatangan</Text>
              <View style={bs.row}>
                <Pressable onPress={() => setPicker("date")} style={[bs.pill, { flex: 1, borderColor: t.border }]}>
                  <Text style={{ color: t.muted }}>Tanggal</Text>
                  <Text style={[bs.label, { color: t.text }]}>{date.toLocaleDateString("id-ID")}</Text>
                </Pressable>
                <Pressable onPress={() => setPicker("time")} style={[bs.pill, { flex: 1, borderColor: t.border }]}>
                  <Text style={{ color: t.muted }}>Jam</Text>
                  <Text style={[bs.label, { color: t.text }]}>{date.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" })}</Text>
                </Pressable>
              </View>
              {picker && <DateTimePicker value={date} mode={picker} minimumDate={picker === "date" ? new Date() : undefined} is24Hour display="default" onChange={selectDate} />}
              <Text style={[bs.muted, { color: t.muted }]}>Estimasi durasi: {offer.service.duration_minutes} menit.</Text>
            </View>
          </ScrollView>
          <View style={[bs.bottom, { backgroundColor: t.card, borderColor: t.border }]}>
            <Pressable onPress={review} style={[bs.action, { backgroundColor: t.hero }]}><Text style={bs.actionText}>Tinjau pemesanan</Text></Pressable>
          </View>
        </>}
    </SafeAreaView>
  );
}
