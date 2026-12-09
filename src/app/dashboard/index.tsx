import { useLocalSearchParams, useRouter } from "expo-router";
import { useContext, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { supabase } from "../../../lib/supabase";
import { ThemeContext } from "../../context/ThemeContext";
import { dashboardStyles, getDashboardTheme } from "../../styles/styling";
// [BARU] Hook akses perangkat: Location (expo-location) & Calendar (expo-calendar)
import {
  addBookingToCalendar,
  getCurrentAddress,
} from "../../hooks/useDeviceAccess";

interface CleanerItem {
  id: string;
  name: string;
  bio: string | null;
  rating: number | null;
  is_available: boolean;
  profile_id: string | null;
}

interface ServiceItem {
  id: string;
  name: string;
  price: number;
  duration_minutes: number;
}

export default function UserDashboard() {
  const { isDarkMode, toggleDarkMode } = useContext(ThemeContext);
  const params = useLocalSearchParams();
  const router = useRouter();

  // State Peran & Profil Pengguna Aktif
  const paramRole = Array.isArray(params.currentRole)
    ? params.currentRole[0]
    : params.currentRole;
  const [activeRole, setActiveRole] = useState<"customer" | "cleaner">(
    (paramRole as "customer" | "cleaner") || "customer",
  );
  const [userId, setUserId] = useState<string | null>(null);
  const [userName, setUserName] = useState<string>("Pengguna");

  // State Data Cloud Supabase
  const [cleanersList, setCleanersList] = useState<CleanerItem[]>([]);
  const [defaultService, setDefaultService] = useState<ServiceItem | null>(
    null,
  );
  const [myCleanerProfile, setMyCleanerProfile] = useState<CleanerItem | null>(
    null,
  );
  const [completedCount, setCompletedCount] = useState<number>(0);
  const [totalIncome, setTotalIncome] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [hiringId, setHiringId] = useState<string | null>(null);

  // ===================================================
  // 1. AMBIL DATA PROFIL & CLOUD DARI SUPABASE
  // ===================================================
  const fetchDashboardData = async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/");
        return;
      }

      setUserId(user.id);

      // Ambil role & nama dari tabel 'profiles'
      const { data: profile } = await supabase
        .from("profiles")
        .select("full_name, role")
        .eq("id", user.id)
        .single();

      const resolvedRole =
        (profile?.role as "customer" | "cleaner") || activeRole;
      setActiveRole(resolvedRole);
      if (profile?.full_name) setUserName(profile.full_name);

      if (resolvedRole === "customer") {
        // MODE CUSTOMER: Ambil daftar cleaner & layanan aktif
        const [cleanersRes, servicesRes] = await Promise.all([
          supabase
            .from("cleaners")
            .select("*")
            .order("rating", { ascending: false }),
          supabase
            .from("services")
            .select("*")
            .eq("is_active", true)
            .limit(1)
            .single(),
        ]);

        if (cleanersRes.data) setCleanersList(cleanersRes.data);
        if (servicesRes.data) setDefaultService(servicesRes.data);
      } else {
        // MODE CLEANER: Ambil data profil cleaner & statistik order dari 'bookings'
        const { data: cleanerRow } = await supabase
          .from("cleaners")
          .select("*")
          .eq("profile_id", user.id)
          .single();

        if (cleanerRow) {
          setMyCleanerProfile(cleanerRow);

          const { data: bookingsData } = await supabase
            .from("bookings")
            .select("total_price, status")
            .eq("cleaner_id", cleanerRow.id);

          if (bookingsData) {
            const done = bookingsData.filter((b) => b.status === "completed");
            const income = done.reduce(
              (sum, b) => sum + (b.total_price || 0),
              0,
            );
            setCompletedCount(done.length);
            setTotalIncome(income);
          }
        }
      }
    } catch (err) {
      console.error("Gagal memuat dashboard:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchDashboardData();
  }, []);

  const onRefresh = () => {
    setRefreshing(true);
    fetchDashboardData();
  };

  // ===================================================
  // 2. HANDLER SEWA CLEANER
  //    (LOCATION -> INSERT BOOKINGS -> CALENDAR + OPTIMISTIC UI)
  // ===================================================
  const handleHireCleaner = async (cleaner: CleanerItem) => {
    if (!cleaner.is_available || hiringId || !userId) return;

    if (!defaultService) {
      Alert.alert(
        "Layanan Belum Tersedia",
        "Tambahkan minimal 1 data layanan di tabel 'services' Supabase terlebih dahulu.",
      );
      return;
    }

    setHiringId(cleaner.id);

    // Optimistic UI: langsung ubah status di layar sebelum response server selesai
    setCleanersList((prev) =>
      prev.map((item) =>
        item.id === cleaner.id ? { ...item, is_available: false } : item,
      ),
    );

    try {
      // [BARU] 1. LOCATION: ambil alamat asli perangkat (null jika ditolak/gagal)
      const address = (await getCurrentAddress()) ?? "Alamat tidak diketahui";
      const scheduledAt = new Date();

      // 2. INSERT booking dengan alamat dari GPS
      const { error } = await supabase.from("bookings").insert([
        {
          user_id: userId,
          service_id: defaultService.id,
          cleaner_id: cleaner.id,
          scheduled_at: scheduledAt.toISOString(),
          address,
          notes: "Pemesanan langsung dari Dashboard",
          total_price: defaultService.price,
          status: "pending",
        },
      ]);

      if (error) throw error;

      // [BARU] 3. CALENDAR: tambahkan jadwal setelah insert sukses
      // (tidak menggagalkan booking jika permission ditolak)
      const savedToCalendar = await addBookingToCalendar({
        cleanerName: cleaner.name,
        address,
        startDate: scheduledAt,
      });

      Alert.alert(
        "Berhasil!",
        `Berhasil menyewa ${cleaner.name}.\nAlamat: ${address}\n` +
          (savedToCalendar
            ? "Jadwal ditambahkan ke kalender."
            : "Jadwal tidak ditambahkan ke kalender."),
      );
    } catch (err: any) {
      // Rollback jika gagal menyimpan ke database
      setCleanersList((prev) =>
        prev.map((item) =>
          item.id === cleaner.id ? { ...item, is_available: true } : item,
        ),
      );
      Alert.alert("Gagal Menyewa", err.message || "Terjadi kesalahan.");
    } finally {
      setHiringId(null);
    }
  };

  // ===================================================
  // 3. HANDLER LOGOUT (HAPUS SESI TOKEN SECURESTORE)
  // ===================================================
  const handleLogout = async () => {
    await supabase.auth.signOut();
    router.replace("/");
  };

  const theme = getDashboardTheme(isDarkMode);
  const isCustomer = activeRole === "customer";

  return (
    <SafeAreaView
      style={[dashboardStyles.container, { backgroundColor: theme.bg }]}
    >
      <ScrollView
        contentContainerStyle={dashboardStyles.scrollContent}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
      >
        <Text style={[dashboardStyles.title, { color: theme.textPrimary }]}>
          Dashboard {isCustomer ? "Pengguna" : "Cleaner"}
        </Text>
        <Text
          style={[dashboardStyles.greetingText, { color: theme.textSecondary }]}
        >
          Halo, {userName}
        </Text>

        {loading ? (
          <ActivityIndicator
            size="large"
            color={theme.buttonBg}
            style={dashboardStyles.loader}
          />
        ) : (
          <>
            {isCustomer ? (
              /* ================= TAMPILAN CUSTOMER ================= */
              cleanersList.length === 0 ? (
                <View
                  style={[
                    dashboardStyles.card,
                    {
                      backgroundColor: theme.cardBg,
                      borderColor: theme.border,
                    },
                  ]}
                >
                  <Text
                    style={[
                      dashboardStyles.emptyText,
                      { color: theme.textSecondary },
                    ]}
                  >
                    Belum ada mitra cleaner terdaftar di database.
                  </Text>
                </View>
              ) : (
                cleanersList.map((cleaner) => {
                  const available = cleaner.is_available;
                  return (
                    <View
                      key={cleaner.id}
                      style={[
                        dashboardStyles.card,
                        {
                          backgroundColor: theme.cardBg,
                          borderColor: theme.border,
                        },
                      ]}
                    >
                      <View style={dashboardStyles.cardHeader}>
                        <Text
                          style={[
                            dashboardStyles.cleanerName,
                            { color: theme.textPrimary },
                          ]}
                        >
                          {cleaner.name}
                        </Text>
                        <View
                          style={[
                            dashboardStyles.badge,
                            available
                              ? dashboardStyles.badgeAvailable
                              : dashboardStyles.badgeBusy,
                          ]}
                        >
                          <Text
                            style={[
                              dashboardStyles.badgeText,
                              available
                                ? dashboardStyles.badgeTextAvailable
                                : dashboardStyles.badgeTextBusy,
                            ]}
                          >
                            {available ? "Tersedia" : "Sedang Disewa"}
                          </Text>
                        </View>
                      </View>

                      <View style={dashboardStyles.divider} />

                      <View style={dashboardStyles.infoRow}>
                        <Text
                          style={[
                            dashboardStyles.infoLabel,
                            { color: theme.textSecondary },
                          ]}
                        >
                          Rating:
                        </Text>
                        <Text
                          style={[
                            dashboardStyles.infoValue,
                            { color: theme.textPrimary },
                          ]}
                        >
                          {cleaner.rating ?? 5.0} ⭐
                        </Text>
                      </View>

                      <View style={dashboardStyles.infoRow}>
                        <Text
                          style={[
                            dashboardStyles.infoLabel,
                            { color: theme.textSecondary },
                          ]}
                        >
                          Biaya Layanan:
                        </Text>
                        <Text
                          style={[
                            dashboardStyles.infoValue,
                            { color: theme.textPrimary },
                          ]}
                        >
                          {defaultService
                            ? `Rp ${defaultService.price.toLocaleString("id-ID")}`
                            : "Rp 50.000 / Jam"}
                        </Text>
                      </View>

                      <TouchableOpacity
                        onPress={() => handleHireCleaner(cleaner)}
                        disabled={!available || hiringId === cleaner.id}
                        style={[
                          dashboardStyles.hireButton,
                          available
                            ? dashboardStyles.hireButtonAvailable
                            : dashboardStyles.hireButtonDisabled,
                        ]}
                        activeOpacity={0.8}
                      >
                        <Text style={dashboardStyles.buttonText}>
                          {available
                            ? "Sewa Cleaner (Hire)"
                            : "Cleaner Sedang Bertugas"}
                        </Text>
                      </TouchableOpacity>
                    </View>
                  );
                })
              )
            ) : (
              /* ================= TAMPILAN CLEANER ================= */
              <View
                style={[
                  dashboardStyles.card,
                  { backgroundColor: theme.cardBg, borderColor: theme.border },
                ]}
              >
                <Text
                  style={[
                    dashboardStyles.cardTitle,
                    { color: theme.textPrimary },
                  ]}
                >
                  Performa Saya ({myCleanerProfile?.name || userName})
                </Text>

                <View style={dashboardStyles.performanceGrid}>
                  <View
                    style={[
                      dashboardStyles.perfBox,
                      { backgroundColor: theme.bg },
                    ]}
                  >
                    <Text
                      style={[
                        dashboardStyles.perfLabel,
                        { color: theme.textSecondary },
                      ]}
                    >
                      Rating Anda
                    </Text>
                    <Text
                      style={[
                        dashboardStyles.perfValue,
                        { color: theme.textPrimary },
                      ]}
                    >
                      {myCleanerProfile?.rating ?? 5.0} ⭐
                    </Text>
                  </View>

                  <View
                    style={[
                      dashboardStyles.perfBox,
                      { backgroundColor: theme.bg },
                    ]}
                  >
                    <Text
                      style={[
                        dashboardStyles.perfLabel,
                        { color: theme.textSecondary },
                      ]}
                    >
                      Total Selesai
                    </Text>
                    <Text
                      style={[
                        dashboardStyles.perfValue,
                        { color: theme.textPrimary },
                      ]}
                    >
                      {completedCount} Order
                    </Text>
                  </View>

                  <View
                    style={[
                      dashboardStyles.perfBox,
                      { backgroundColor: theme.bg },
                    ]}
                  >
                    <Text
                      style={[
                        dashboardStyles.perfLabel,
                        { color: theme.textSecondary },
                      ]}
                    >
                      Pendapatan
                    </Text>
                    <Text
                      style={[
                        dashboardStyles.perfValue,
                        dashboardStyles.incomeValue,
                      ]}
                    >
                      Rp {totalIncome.toLocaleString("id-ID")}
                    </Text>
                  </View>

                  <View
                    style={[
                      dashboardStyles.perfBox,
                      { backgroundColor: theme.bg },
                    ]}
                  >
                    <Text
                      style={[
                        dashboardStyles.perfLabel,
                        { color: theme.textSecondary },
                      ]}
                    >
                      Status Mitra
                    </Text>
                    <Text
                      style={[
                        dashboardStyles.perfValue,
                        { color: theme.textPrimary },
                      ]}
                    >
                      {myCleanerProfile?.is_available !== false
                        ? "Tersedia"
                        : "Bertugas"}
                    </Text>
                  </View>
                </View>
              </View>
            )}
          </>
        )}

        {/* Tombol Navigasi & Dark Mode */}
        <View style={dashboardStyles.buttonActionContainer}>
          <TouchableOpacity
            onPress={toggleDarkMode}
            style={[
              dashboardStyles.actionButton,
              { backgroundColor: theme.buttonBg },
            ]}
            activeOpacity={0.8}
          >
            <Text style={dashboardStyles.buttonText}>
              Ubah ke {isDarkMode ? "Mode Terang" : "Mode Gelap"}
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={handleLogout}
            style={[dashboardStyles.actionButton, dashboardStyles.logoutButton]}
            activeOpacity={0.8}
          >
            <Text style={dashboardStyles.buttonText}>Keluar (Sign Out)</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
