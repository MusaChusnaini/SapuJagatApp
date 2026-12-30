import { useAuth } from "@/context/AuthContext";
import { ThemeContext } from "@/context/ThemeContext";
import {
  loadDashboard,
  setCleanerAvailability,
  updateBookingStatus,
  subscribeToBookingChanges,
  type BookingStatusTarget,
  type DashboardData,
  type CleanerItem,
  type BookingItem,
} from "@/services/dashboardService";
import { ds, homeTheme } from "@/styles/homeDashboard";
import { useFocusEffect, useRouter } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useContext, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator, Switch, Modal, Pressable, RefreshControl,
  ScrollView, Text, TextInput, View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

const money = (value: number) =>
  "Rp " + Number(value).toLocaleString("id-ID");

const dateText = (value: string) =>
  new Date(value).toLocaleString("id-ID", {
    weekday: "short", day: "numeric", month: "short",
    hour: "2-digit", minute: "2-digit",
  });

const statusNames: Record<string, string> = {
  pending: "Menunggu", accepted: "Diterima",
  confirmed: "Dikonfirmasi",
  in_progress: "Dikerjakan", review: "Pemeriksaan",
  completed: "Selesai", cancelled: "Dibatalkan",
  rejected: "Ditolak",
};

type Filter = "all" | "active" | "completed";
const isActive = (b: BookingItem) =>
  !["completed", "cancelled", "rejected"].includes(b.status);

export default function UserDashboard() {
  const router = useRouter();
  const { session, profile, signOut } = useAuth();
  const { isDarkMode, toggleDarkMode } = useContext(ThemeContext);
  const t = homeTheme(isDarkMode);
  const role = profile?.role;
  const userId = session?.user.id;
  const customer = role === "customer";

  const [data, setData] = useState<DashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState("");
  const [selected, setSelected] = useState("");
  const [search, setSearch] = useState("");
  const [tab, setTab] = useState<"home" | "jobs" | "cleaners">("home");
  const [filter, setFilter] = useState<Filter>("all");
  const requestId = useRef(0);
  const hasLoaded = useRef(false);
  const [availabilityBusy, setAvailabilityBusy] = useState(false);
  const [availabilityError, setAvailabilityError] = useState("");
  const [logoutVisible, setLogoutVisible] = useState(false);
  const [loggingOut, setLoggingOut] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const logoutLock = useRef(false);
  const [bookingAction, setBookingAction] = useState<{
    booking: BookingItem;
    nextStatus: BookingStatusTarget;
    label: string;
  } | null>(null);

  const [bookingBusy, setBookingBusy] = useState(false);
  const [bookingActionError, setBookingActionError] = useState("");

  const bookingLock = useRef(false);

  const fetchData = useCallback(async (refresh = false) => {
    if (!userId || !role) return;
    const id = ++requestId.current;
    setLoading(!refresh);
    setRefreshing(refresh);
    setError("");
    try {
      const startTime = Date.now();

      console.log("[Dashboard] Mulai memuat", role);

      const result = await loadDashboard(userId, role);

      console.log(
        "[Dashboard] Berhasil dimuat",
        Date.now() - startTime,
        "ms"
      );
      console.log("[Dashboard] Request ID:", id, requestId.current);
      if (requestId.current !== id) return;
      setData(result);
      hasLoaded.current = true;
      setSelected((prev) =>
        result.services.some((s) => s.id === prev && s.is_active)
          ? prev : result.services.find((s) => s.is_active)?.id ?? "",
      );
    } catch (err) {
      if (requestId.current === id) setError(
        err instanceof Error ? err.message : "Gagal memuat data.",
      );
    } finally {
      console.log("[Dashboard] Finally:", id, requestId.current);

      if (requestId.current === id) {
        setLoading(false);
        setRefreshing(false);
      }
    }
  }, [userId, role]);

  // Memuat data pertama kali ketika identitas pengguna tersedia.
  useEffect(() => {
    hasLoaded.current = false;

    if (!userId || !role) return;

    void fetchData();

    return () => {
      requestId.current++;
    };
  }, [userId, role, fetchData]);

  // Memperbarui data ketika kembali ke dashboard.
  useFocusEffect(
    useCallback(() => {
      if (hasLoaded.current) {
        void fetchData(true);
      }
    }, [fetchData])
  );

  const linkedCleanerId = data?.cleanerProfile?.id;

  const hasDashboardData = data !== null;

  useEffect(() => {
    if (!userId || !role || !hasDashboardData) return;

    const column =
      role === "customer" ? "user_id" : "cleaner_id";

    const targetId =
      role === "customer" ? userId : linkedCleanerId;

    if (!targetId) return;

    return subscribeToBookingChanges(
      column,
      targetId,
      () => {
        void fetchData(true);
      }
    );
  }, [
    userId,
    role,
    linkedCleanerId,
    hasDashboardData,
    fetchData,
  ]);

  const services = data?.services.filter((s) => s.is_active) ?? [];
  const service = services.find((s) => s.id === selected);
  const cleaners = data?.cleaners.filter((c) =>
    c.name.toLowerCase().includes(search.trim().toLowerCase()),
  ) ?? [];
  const bookings = data?.bookings ?? [];
  const active = bookings.filter(isActive);
  const completed = bookings.filter((b) => b.status === "completed");
  const total = completed.reduce((sum, b) => sum + Number(b.total_price), 0);
  const filtered = bookings.filter((b) =>
    filter === "all" || (filter === "active" ? isActive(b) : b.status === "completed"),
  );

  async function logout() {
    if (logoutLock.current) return;

    logoutLock.current = true;
    setLoggingOut(true);
    setLogoutError("");

    try {
      await signOut();
      setLogoutVisible(false);
    } catch {
      setLogoutError("Gagal keluar dari akun. Silakan coba lagi.");
    } finally {
      logoutLock.current = false;
      setLoggingOut(false);
    }
  }

  async function handleAvailability(available: boolean) {
    if (
      customer ||
      !data?.cleanerProfile ||
      !userId ||
      availabilityBusy
    ) return;

    setAvailabilityBusy(true);
    setAvailabilityError("");

    try {
      await setCleanerAvailability(
        data.cleanerProfile.id,
        userId,
        available
      );

      await fetchData(true);
    } catch (error) {
      setAvailabilityError(
        error instanceof Error
          ? error.message
          : "Gagal memperbarui ketersediaan."
      );
    } finally {
      setAvailabilityBusy(false);
    }
  }

  function hire(cleaner: CleanerItem) {
    if (!customer || !service || !cleaner.is_available) return;
    router.push({
      pathname: "/cleaner-info",
      params: {
        cleanerId: cleaner.id, cleanerName: cleaner.name,
        cleanerBio: cleaner.bio || "Petugas kebersihan",
        rating: cleaner.rating == null ? "unrated" : String(cleaner.rating),
        isAvailable: String(cleaner.is_available),
        serviceId: service.id, serviceName: service.name,
        servicePrice: String(service.price),
        durationMinutes: String(service.duration_minutes),
      },
    });
  }

  function openBookingAction(
    booking: BookingItem,
    nextStatus: BookingStatusTarget,
    label: string
  ) {
    setBookingActionError("");

    setBookingAction({
      booking,
      nextStatus,
      label,
    });
  }

  async function handleBookingAction() {
    if (!bookingAction || bookingLock.current) return;

    bookingLock.current = true;
    setBookingBusy(true);
    setBookingActionError("");

    try {
      await updateBookingStatus(
        bookingAction.booking.id,
        bookingAction.booking.status,
        bookingAction.nextStatus
      );

      setBookingAction(null);

      await fetchData(true);
    } catch (error) {
      setBookingActionError(
        error instanceof Error
          ? error.message
          : "Status pesanan gagal diperbarui."
      );
    } finally {
      bookingLock.current = false;
      setBookingBusy(false);
    }
  }

  function renderCleanerSection(fullList = false) {
    const visibleCleaners = fullList
      ? cleaners
      : cleaners.slice(0, 2);

    return (
      <View style={ds.section}>
        <View style={ds.between}>
          <Text style={[ds.title, { color: t.text, flex: 1 }]}>
            {fullList ? "Semua petugas" : "Petugas kebersihan"}
          </Text>

          {fullList ? (
            <Pressable onPress={() => setTab("home")}>
              <Text style={[ds.label, { color: t.green }]}>
                Kembali
              </Text>
            </Pressable>
          ) : cleaners.length > 2 ? (
            <Pressable onPress={() => setTab("cleaners")}>
              <Text style={[ds.label, { color: t.green }]}>
                Lihat semua
              </Text>
            </Pressable>
          ) : null}
        </View>

        <View
          style={[
            ds.inputRow,
            {
              backgroundColor: t.card,
              borderColor: t.border,
            },
          ]}
        >
          <SymbolView
            name={{
              android: "search",
              ios: "magnifyingglass",
              web: "search",
            }}
            tintColor={t.muted}
            size={20}
          />

          <TextInput
            value={search}
            onChangeText={setSearch}
            placeholder="Cari nama cleaner"
            placeholderTextColor={t.muted}
            style={[ds.input, { color: t.text }]}
          />
        </View>

        {visibleCleaners.length === 0 && (
          <Text style={{ color: t.muted }}>
            Tidak ada cleaner yang ditemukan.
          </Text>
        )}

        {visibleCleaners.map((c) => (
          <View
            key={c.id}
            style={[
              ds.card,
              {
                backgroundColor: t.card,
                borderColor: t.border,
              },
            ]}
          >
            <View style={ds.row}>
              <View
                style={[
                  ds.avatar,
                  { backgroundColor: t.soft },
                ]}
              >
                <Text style={[ds.title, { color: t.green }]}>
                  {c.name.charAt(0).toUpperCase()}
                </Text>
              </View>

              <View style={{ flex: 1, gap: 4 }}>
                <Text style={[ds.label, { color: t.text }]}>
                  {c.name}
                </Text>

                <Text style={[ds.small, { color: t.muted }]}>
                  {c.rating == null
                    ? "Belum dinilai"
                    : "★ " + Number(c.rating).toFixed(1)}
                </Text>
              </View>

              <View
                style={[
                  ds.badge,
                  {
                    backgroundColor: c.is_available
                      ? t.soft
                      : t.amberBg,
                  },
                ]}
              >
                <Text
                  style={[
                    ds.small,
                    {
                      color: c.is_available
                        ? t.green
                        : t.amber,
                    },
                  ]}
                >
                  {c.is_available ? "Tersedia" : "Bertugas"}
                </Text>
              </View>
            </View>

            {!!c.bio && (
              <Text
                numberOfLines={2}
                style={[ds.body, { color: t.muted }]}
              >
                {c.bio}
              </Text>
            )}

            <Pressable
              disabled={!service || !c.is_available}
              onPress={() => hire(c)}
              style={[
                ds.primary,
                {
                  backgroundColor:
                    !service || !c.is_available
                      ? "#64766D"
                      : t.hero,
                },
              ]}
            >
              <Text style={ds.primaryText}>
                {!c.is_available
                  ? "Belum tersedia"
                  : !service
                    ? "Pilih layanan dahulu"
                    : "Pesan layanan"}
              </Text>
            </Pressable>
          </View>
        ))}
      </View>
    );
  }

  function bookingCard(b: BookingItem) {
    const done = b.status === "completed";
    const cancelled = ["cancelled", "rejected"].includes(b.status);
    const cleanerId = data?.cleanerProfile?.id;

    const canManage =
      role === "cleaner" &&
      !!cleanerId &&
      b.cleaner_id === cleanerId;
    return (
      <View key={b.id} style={[ds.card, { backgroundColor: t.card, borderColor: t.border }]}>
        <View style={ds.between}>
          <Text style={[ds.label, { color: t.text, flex: 1 }]}>
            {data?.services.find((s) => s.id === b.service_id)?.name ?? "Layanan kebersihan"}
          </Text>
          <View style={[ds.badge, { backgroundColor: done ? t.soft : cancelled ? t.redBg : t.amberBg }]}>
            <Text style={[ds.small, { fontWeight: "700", color: done ? t.green : cancelled ? t.red : t.amber }]}>
              {statusNames[b.status] ?? b.status}
            </Text>
          </View>
        </View>
        <View style={ds.row}>
          <SymbolView name={{ android: "calendar_month", ios: "calendar", web: "calendar_month" }} tintColor={t.green} size={18} />
          <Text style={[ds.body, { color: t.muted, flex: 1 }]}>{dateText(b.scheduled_at)}</Text>
        </View>
        <View style={ds.row}>
          <SymbolView name={{ android: "location_on", ios: "mappin", web: "location_on" }} tintColor={t.green} size={18} />
          <Text style={[ds.body, { color: t.muted, flex: 1 }]}>{b.address}</Text>
        </View>
        {b.notes ? <Text style={[ds.body, { color: t.muted }]}>{b.notes}</Text> : null}
        <Text style={[ds.label, { color: t.green }]}>{money(b.total_price)}</Text>
        {canManage && b.status === "pending" && (
          <View style={ds.row}>
            <Pressable
              disabled={bookingBusy}
              onPress={() =>
                openBookingAction(
                  b,
                  "cancelled",
                  "Tolak pesanan"
                )
              }
              style={[
                ds.primary,
                {
                  flex: 1,
                  backgroundColor: t.redBg,
                },
              ]}
            >
              <Text style={{ color: t.red, fontWeight: "700" }}>
                Tolak
              </Text>
            </Pressable>

            <Pressable
              disabled={bookingBusy}
              onPress={() =>
                openBookingAction(
                  b,
                  "confirmed",
                  "Terima pesanan"
                )
              }
              style={[
                ds.primary,
                {
                  flex: 1,
                  backgroundColor: t.hero,
                },
              ]}
            >
              <Text style={ds.primaryText}>
                Terima
              </Text>
            </Pressable>
          </View>
        )}

        {canManage && b.status === "confirmed" && (
          <Pressable
            disabled={bookingBusy}
            onPress={() =>
              openBookingAction(
                b,
                "completed",
                "Selesaikan pekerjaan"
              )
            }
            style={[
              ds.primary,
              { backgroundColor: t.hero },
            ]}
          >
            <Text style={ds.primaryText}>
              Selesaikan pekerjaan
            </Text>
          </Pressable>
        )}

        {customer && b.status === "pending" && (
          <Pressable
            disabled={bookingBusy}
            onPress={() =>
              openBookingAction(
                b,
                "cancelled",
                "Batalkan pesanan"
              )
            }
            style={[
              ds.primary,
              { backgroundColor: t.redBg },
            ]}
          >
            <Text style={{ color: t.red, fontWeight: "700" }}>
              Batalkan pesanan
            </Text>
          </Pressable>
        )}
      </View>
    );
  }

  return (
    <SafeAreaView style={[ds.page, { backgroundColor: t.bg }]}>
      <Modal
        visible={logoutVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!loggingOut) setLogoutVisible(false);
        }}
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
            accessibilityViewIsModal
            style={{
              width: "100%",
              maxWidth: 380,
              backgroundColor: t.card,
              borderColor: t.border,
              borderWidth: 1,
              borderRadius: 26,
              padding: 24,
              gap: 16,
              alignItems: "center",
            }}
          >
            <View
              style={{
                width: 64,
                height: 64,
                borderRadius: 32,
                backgroundColor: t.soft,
                justifyContent: "center",
                alignItems: "center",
              }}
            >
              <SymbolView
                name={{
                  android: "logout",
                  ios: "rectangle.portrait.and.arrow.right",
                  web: "logout",
                }}
                size={32}
                tintColor={t.green}
              />
            </View>

            <Text
              style={[
                ds.title,
                { color: t.text, fontSize: 22 },
              ]}
            >
              Keluar akun?
            </Text>

            <Text
              style={[
                ds.body,
                {
                  color: t.muted,
                  textAlign: "center",
                },
              ]}
            >
              Apakah kamu yakin ingin keluar dari akun SapuJagat?
            </Text>

            {!!logoutError && (
              <Text
                style={{
                  color: t.red,
                  textAlign: "center",
                }}
              >
                {logoutError}
              </Text>
            )}

            <View
              style={{
                flexDirection: "row",
                gap: 12,
                width: "100%",
                marginTop: 6,
              }}
            >
              <Pressable
                disabled={loggingOut}
                onPress={() => setLogoutVisible(false)}
                style={[
                  ds.primary,
                  {
                    flex: 1,
                    backgroundColor: t.soft,
                    borderWidth: 1,
                    borderColor: t.border,
                  },
                ]}
              >
                <Text
                  style={{
                    color: t.green,
                    fontWeight: "700",
                    fontSize: 14,
                  }}
                >
                  Batal
                </Text>
              </Pressable>

              <Pressable
                disabled={loggingOut}
                onPress={logout}
                style={[
                  ds.primary,
                  {
                    flex: 1,
                    backgroundColor: t.hero,
                    opacity: loggingOut ? 0.6 : 1,
                  },
                ]}
              >
                {loggingOut ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={ds.primaryText}>Keluar</Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
      <Modal
        visible={bookingAction !== null}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!bookingBusy) setBookingAction(null);
        }}
      >
        <View
          style={{
            flex: 1,
            backgroundColor: "rgba(15,35,27,0.55)",
            justifyContent: "center",
            alignItems: "center",
            padding: 24,
          }}
        >
          <View
            style={{
              width: "100%",
              maxWidth: 380,
              backgroundColor: t.card,
              borderRadius: 24,
              padding: 24,
              gap: 16,
            }}
          >
            <Text
              style={[
                ds.title,
                { color: t.text, textAlign: "center" },
              ]}
            >
              {bookingAction?.label}?
            </Text>

            <Text
              style={[
                ds.body,
                { color: t.muted, textAlign: "center" },
              ]}
            >
              {bookingAction?.nextStatus === "completed"
                ? "Pastikan pekerjaan kebersihan telah selesai."
                : bookingAction?.nextStatus === "cancelled"
                  ? "Pesanan akan dibatalkan dan jadwal dilepaskan."
                  : "Pastikan Anda siap menerima pekerjaan ini."}
            </Text>

            {!!bookingActionError && (
              <Text style={{ color: t.red }}>
                {bookingActionError}
              </Text>
            )}

            <View style={ds.row}>
              <Pressable
                disabled={bookingBusy}
                onPress={() => setBookingAction(null)}
                style={[
                  ds.primary,
                  {
                    flex: 1,
                    backgroundColor: t.soft,
                  },
                ]}
              >
                <Text style={{ color: t.green, fontWeight: "700" }}>
                  Kembali
                </Text>
              </Pressable>

              <Pressable
                disabled={bookingBusy}
                onPress={handleBookingAction}
                style={[
                  ds.primary,
                  {
                    flex: 1,
                    backgroundColor: t.hero,
                    opacity: bookingBusy ? 0.6 : 1,
                  },
                ]}
              >
                {bookingBusy ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={ds.primaryText}>
                    Konfirmasi
                  </Text>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
      <View style={ds.header}>
        <View style={ds.brandRow}>
          <View style={[ds.logo, { backgroundColor: t.hero }]}>
            <SymbolView name={{ android: "cleaning_services", ios: "sparkles", web: "cleaning_services" }} tintColor="#FFFFFF" size={24} />
          </View>
          <View>
            <Text style={[ds.brand, { color: t.text }]}>SapuJagat</Text>
            <Text style={[ds.small, { color: t.muted }]}>Home Cleaning</Text>
          </View>
        </View>
        <View style={ds.row}>
          <Pressable accessibilityLabel="Ubah tema" onPress={toggleDarkMode} style={[ds.iconBtn, { borderColor: t.border, backgroundColor: t.card }]}>
            <SymbolView name={{ android: isDarkMode ? "light_mode" : "dark_mode", ios: isDarkMode ? "sun.max" : "moon", web: isDarkMode ? "light_mode" : "dark_mode" }} size={22} tintColor={t.green} />
          </Pressable>
          <Pressable
            accessibilityLabel="Keluar akun"
            onPress={() => {
              setLogoutError("");
              setLogoutVisible(true);
            }}
            style={[
              ds.iconBtn,
              {
                borderColor: t.border,
                backgroundColor: t.card,
              },
            ]}
          >
            <SymbolView
              name={{
                android: "logout",
                ios: "rectangle.portrait.and.arrow.right",
                web: "logout",
              }}
              tintColor={t.green}
              size={22}
            />
          </Pressable>
        </View>
      </View>

      {loading ? (
        <View style={ds.center}><ActivityIndicator size="large" color={t.green} /><Text style={{ color: t.muted }}>Memuat dashboard...</Text></View>
      ) : error ? (
        <View style={ds.center}>
          <Text style={[ds.title, { color: t.text }]}>Oops, data belum tersedia</Text>
          <Text style={{ color: t.muted }}>{error}</Text>
          <Pressable onPress={() => fetchData()} style={[ds.primary, { backgroundColor: t.hero }]}><Text style={ds.primaryText}>Coba lagi</Text></Pressable>
        </View>
      ) : (
        <ScrollView key={tab} contentContainerStyle={ds.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => fetchData(true)} />}>
          {tab === "cleaners" && customer ? (
            renderCleanerSection(true)
          ) : tab === "home" ? (
            <>
              <View style={[ds.hero, { backgroundColor: t.hero }]}>
                <View style={ds.heroIcon}><SymbolView name={{ android: "home", ios: "house", web: "home" }} size={136} tintColor="#FFFFFF" /></View>
                <Text style={[ds.small, { color: "#B9E8CB", fontWeight: "700" }]}>{customer ? "CUSTOMER" : "CLEANER"}</Text>
                <Text style={ds.heroTitle}>Halo, {profile?.full_name || "Pengguna"}!</Text>
                <Text style={ds.heroText}>{customer ? "Rumah bersih, nyaman, dan terawat. Pesan layanan sesuai kebutuhan hunian Anda." : "Pantau permintaan dan jadwal kebersihan rumah pelanggan."}</Text>
              </View>
              <View style={ds.stats}>
                {[{ title: customer ? "Pesanan aktif" : "Tugas aktif", value: data?.bookingError ? "—" : active.length },
                  { title: "Selesai", value: data?.bookingError ? "—" : completed.length }].map((s) => (
                  <View key={s.title} style={[ds.stat, { backgroundColor: t.card, borderColor: t.border }]}>
                    <Text style={[ds.small, { color: t.muted }]}>{s.title}</Text>
                    <Text style={[ds.statValue, { color: t.text }]}>{s.value}</Text>
                  </View>
                ))}
              </View>
              {customer ? (
                <>
                  <View style={ds.section}>
                    <Text style={[ds.title, { color: t.text }]}>Pilih layanan</Text>
                    {services.length === 0 && <Text style={{ color: t.muted }}>Belum ada layanan aktif.</Text>}
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 10 }}>
                      {services.map((s) => (
                        <Pressable key={s.id} accessibilityState={{ selected: selected === s.id }} onPress={() => setSelected(s.id)} style={[ds.service, { backgroundColor: selected === s.id ? t.soft : t.card, borderColor: selected === s.id ? t.green : t.border }]}>
                          <SymbolView name={{ android: "cleaning_services", ios: "sparkles", web: "cleaning_services" }} tintColor={t.green} size={24} />
                          <Text style={[ds.label, { color: t.text }]}>{s.name}</Text>
                          {s.description ? <Text numberOfLines={3} style={[ds.small, { color: t.muted }]}>{s.description}</Text> : null}
                          <Text style={[ds.small, { color: t.muted }]}>{s.duration_minutes} menit</Text>
                          <Text style={[ds.label, { color: t.green }]}>{money(s.price)}</Text>
                          {selected === s.id && <Text style={[ds.small, { color: t.green, fontWeight: "700" }]}>Dipilih</Text>}
                        </Pressable>
                      ))}
                    </ScrollView>
                  </View>
                {renderCleanerSection()}
               </>
              ) : (
                <View style={[ds.card, { backgroundColor: t.card, borderColor: t.border }]}>
                  <Text style={[ds.title, { color: t.text }]}>Profil pekerjaan</Text>
                  {!data?.cleanerProfile ? <Text style={{ color: t.muted }}>Profil cleaner belum terhubung dengan akun ini.</Text> : (
                    <>
                      <Text style={[ds.label, { color: t.text }]}>{data.cleanerProfile.name}</Text>
                      <Text style={{ color: t.muted }}>{data.cleanerProfile.rating == null ? "Belum dinilai" : "Rating " + Number(data.cleanerProfile.rating).toFixed(1)}</Text>
                      <View
                        style={[
                          ds.between,
                          {
                            backgroundColor: t.soft,
                            padding: 12,
                            borderRadius: 14,
                          },
                        ]}
                      >
                        <View style={{ flex: 1, gap: 4 }}>
                          <Text style={[ds.label, { color: t.text }]}>
                            Ketersediaan
                          </Text>

                          <Text style={[ds.small, { color: t.muted }]}>
                            {data.cleanerProfile.is_available
                              ? "Menerima pesanan baru"
                              : "Tidak menerima pesanan baru"}
                          </Text>
                        </View>

                        <Switch
                          value={data.cleanerProfile.is_available}
                          onValueChange={handleAvailability}
                          disabled={availabilityBusy}
                          trackColor={{
                            false: t.border,
                            true: t.green,
                          }}
                          thumbColor="#FFFFFF"
                        />
                      </View>

                      {!!availabilityError && (
                        <Text style={{ color: t.red }}>
                          {availabilityError}
                        </Text>
                      )}
                      <Text style={[ds.small, { color: t.muted }]}>Nilai layanan selesai</Text>
                      <Text style={[ds.statValue, { color: t.green }]}>{data.bookingError ? "—" : money(total)}</Text>
                    </>
                  )}
                </View>
              )}
              <View style={ds.section}>
                <View style={ds.between}>
                  <Text style={[ds.title, { color: t.text }]}>Pekerjaan aktif</Text>
                  <Pressable onPress={() => { setFilter("active"); setTab("jobs"); }}><Text style={[ds.label, { color: t.green }]}>Lihat semua</Text></Pressable>
                </View>
                {data?.bookingError ? <Text style={{ color: t.red }}>{data.bookingError}</Text> : active.length ? active.slice(0, 2).map(bookingCard) : <Text style={{ color: t.muted }}>Belum ada pekerjaan aktif.</Text>}
              </View>
            </>
          ) : (
            <View style={ds.section}>
              <Text style={[ds.title, { color: t.text }]}>{customer ? "Pesanan saya" : "Tugas saya"}</Text>
              <View style={ds.filters}>
                {([{ id: "all", text: "Semua" }, { id: "active", text: "Aktif" }, { id: "completed", text: "Selesai" }] as const).map((f) => (
                  <Pressable key={f.id} onPress={() => setFilter(f.id)} style={[ds.filter, { backgroundColor: filter === f.id ? t.soft : t.card, borderColor: filter === f.id ? t.green : t.border }]}>
                    <Text style={[ds.label, { color: t.green }]}>{f.text}</Text>
                  </Pressable>
                ))}
              </View>
              {data?.bookingError ? <Text style={{ color: t.red }}>{data.bookingError}</Text> : filtered.length ? filtered.map(bookingCard) : <Text style={{ color: t.muted }}>Belum ada data pada kategori ini.</Text>}
            </View>
          )}
        </ScrollView>
      )}

      <View style={[ds.bottom, { backgroundColor: t.card, borderColor: t.border }]}>
        <Pressable onPress={() => setTab("home")} accessibilityState={{ selected: tab === "home" }} style={[ds.nav, { backgroundColor: tab === "home" ? t.soft : t.card }]}>
          <SymbolView name={{ android: "dashboard", ios: "house", web: "dashboard" }} tintColor={tab === "home" ? t.green : t.muted} size={23} />
          <Text style={[ds.small, { color: tab === "home" ? t.green : t.muted }]}>Beranda</Text>
        </Pressable>
        <Pressable onPress={() => { setFilter("all"); setTab("jobs"); }} accessibilityState={{ selected: tab === "jobs" }} style={[ds.nav, { backgroundColor: tab === "jobs" ? t.soft : t.card }]}>
          <SymbolView name={{ android: "assignment", ios: "list.clipboard", web: "assignment" }} tintColor={tab === "jobs" ? t.green : t.muted} size={23} />
          <Text style={[ds.small, { color: tab === "jobs" ? t.green : t.muted }]}>{customer ? "Pesanan" : "Tugas"}</Text>
        </Pressable>
      </View>
    </SafeAreaView>
  );
}
