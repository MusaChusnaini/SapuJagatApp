import { supabase } from "../../lib/supabase";
import type { Booking, Cleaner, Service } from "../../types/database";
import type { AppRole } from "@/context/AuthContext";

export type CleanerItem = Pick<Cleaner,
  "id" | "name" | "bio" | "rating" | "is_available" | "profile_id">;
export type ServiceItem = Pick<Service,
  "id" | "name" | "description" | "price" | "duration_minutes" | "is_active">;
export type BookingItem = Pick<Booking,
  "id" | "service_id" | "cleaner_id" | "scheduled_at" |
  "address" | "notes" | "status" | "total_price">;

export type BookingStatusTarget =
  | "confirmed"
  | "cancelled"
  | "completed";

export async function updateBookingStatus(
  bookingId: string,
  currentStatus: BookingItem["status"],
  nextStatus: BookingStatusTarget
): Promise<void> {
  const { data, error } = await supabase
    .from("bookings")
    .update({
      status: nextStatus,
    })
    .eq("id", bookingId)
    .eq("status", currentStatus)
    .select("id")
    .maybeSingle();

  if (error) {
    throw new Error(error.message);
  }

  if (!data) {
    throw new Error(
      "Status pesanan sudah berubah atau akses tidak diizinkan."
    );
  }
}

export interface DashboardData {
  cleaners: CleanerItem[];
  services: ServiceItem[];
  bookings: BookingItem[];
  cleanerProfile: CleanerItem | null;
  bookingError: string | null;
}

async function readBookings(
  column: "user_id" | "cleaner_id",
  id: string,
  signal: AbortSignal
) {
  const { data, error } = await supabase
    .from("bookings")
    .select(
      "id, service_id, cleaner_id, scheduled_at, address, notes, status, total_price"
    )
    .eq(column, id)
    .order("scheduled_at", { ascending: false })
    .abortSignal(signal);

  return {
    bookings: (data ?? []) as BookingItem[],
    bookingError: error
      ? "Riwayat pekerjaan gagal dimuat."
      : null,
  };
}

async function loadDashboardRequest(
  userId: string,
  role: AppRole,
  signal: AbortSignal
): Promise<DashboardData> {
  const servicesRequest = supabase
    .from("services")
    .select(
      "id, name, description, price, duration_minutes, is_active"
    )
    .order("name")
    .abortSignal(signal);

  const cleanersRequest = supabase
    .from("cleaners")
    .select(
      "id, name, bio, rating, is_available, profile_id"
    )
    .abortSignal(signal);

  if (role === "customer") {
    const [serviceRes, cleanerRes, history] =
      await Promise.all([
        servicesRequest,
        cleanersRequest.order("rating", {
          ascending: false,
          nullsFirst: false,
        }),
        readBookings("user_id", userId, signal),
      ]);

    if (serviceRes.error || cleanerRes.error) {
      throw new Error("Katalog layanan gagal dimuat.");
    }

    return {
      services: serviceRes.data ?? [],
      cleaners: cleanerRes.data ?? [],
      cleanerProfile: null,
      ...history,
    };
  }

  const [serviceRes, cleanerRes] = await Promise.all([
    servicesRequest,
    cleanersRequest
      .eq("profile_id", userId)
      .maybeSingle(),
  ]);

  if (serviceRes.error || cleanerRes.error) {
    throw new Error("Data cleaner gagal dimuat.");
  }

  const cleanerProfile = cleanerRes.data ?? null;

  const history = cleanerProfile
    ? await readBookings(
        "cleaner_id",
        cleanerProfile.id,
        signal
      )
    : {
        bookings: [],
        bookingError: null,
      };

  return {
    services: serviceRes.data ?? [],
    cleaners: cleanerProfile ? [cleanerProfile] : [],
    cleanerProfile,
    ...history,
  };
}

export async function loadDashboard(
  userId: string,
  role: AppRole
): Promise<DashboardData> {
  if (!userId) {
    throw new Error("Sesi tidak tersedia.");
  }

  for (let attempt = 1; attempt <= 2; attempt++) {
    const controller = new AbortController();

    let timer: ReturnType<typeof setTimeout> | undefined;
    let timedOut = false;

    try {
      console.log(
        `[Dashboard] Percobaan pemuatan ke-${attempt}`
      );

      const result = await Promise.race([
        loadDashboardRequest(
          userId,
          role,
          controller.signal
        ),

        new Promise<never>((_, reject) => {
          timer = setTimeout(() => {
            timedOut = true;

            reject(
              new Error(
                "Waktu pemuatan habis. Silakan coba lagi."
              )
            );

            controller.abort();
          }, 10000);
        }),
      ]);

      return result;
    } catch (error) {
      if (!timedOut || attempt === 2) {
        throw error;
      }

      console.log(
        "[Dashboard] Timeout, mencoba memuat ulang..."
      );
    } finally {
      if (timer !== undefined) {
        clearTimeout(timer);
      }

      controller.abort();
    }
  }

  throw new Error("Dashboard gagal dimuat.");
}

export async function setCleanerAvailability(
  cleanerId: string,
  userId: string,
  available: boolean
): Promise<void> {
  const { data, error } = await supabase
    .from("cleaners")
    .update({
      is_available: available,
    })
    .eq("id", cleanerId)
    .eq("profile_id", userId)
    .select("id")
    .maybeSingle();

  if (error) throw new Error(error.message);

  if (!data) {
    throw new Error("Ketersediaan gagal diperbarui.");
  }
}

export function subscribeToBookingChanges(
  column: "user_id" | "cleaner_id",
  id: string,
  onChange: () => void
) {
  let active = true;
  const filter = `${column}=eq.${id}`;

  const notifyChange = () => {
    if (active) onChange();
  };

  const channel = supabase
    .channel(`booking-changes-${column}-${id}`)
    .on(
      "postgres_changes",
      {
        event: "INSERT",
        schema: "public",
        table: "bookings",
        filter,
      },
      notifyChange
    )
    .on(
      "postgres_changes",
      {
        event: "UPDATE",
        schema: "public",
        table: "bookings",
        filter,
      },
      notifyChange
    )
    .subscribe();

  return () => {
    active = false;
    void supabase.removeChannel(channel);
  };
}
