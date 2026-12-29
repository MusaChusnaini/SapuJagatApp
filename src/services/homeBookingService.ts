import { supabase } from "../../lib/supabase";
import type { HomeDraft } from "@/context/HomeBookingContext";

export class BookingScheduleConflictError extends Error {
  constructor() {
    super("Jadwal cleaner tidak tersedia.");
    this.name = "BookingScheduleConflictError";
  }
}

export interface HomeOffer {
  service: { id: string; name: string; price: number; duration_minutes: number; is_active: boolean };
  cleaner: { id: string; name: string; rating: number | null; bio: string | null; is_available: boolean };
}

export async function getHomeOffer(serviceId: string, cleanerId: string): Promise<HomeOffer> {
  if (!serviceId || !cleanerId) return Promise.reject(new Error("Layanan atau cleaner belum dipilih."));

  const [service, cleaner] = await Promise.all([
    supabase.from("services").select("id,name,price,duration_minutes,is_active").eq("id", serviceId).single(),
    supabase.from("cleaners").select("id,name,rating,bio,is_available").eq("id", cleanerId).single(),
  ]);

  if (service.error || cleaner.error || !service.data || !cleaner.data) {
    throw new Error("Informasi layanan atau cleaner tidak dapat dimuat.");
  }

  if (!service.data.is_active || !cleaner.data.is_available) {
    throw new Error("Layanan atau cleaner tidak tersedia saat ini.");
  }

  const price = Number(service.data.price);
  const duration = Number(service.data.duration_minutes);

  if (!Number.isFinite(price) || price < 0 || !Number.isFinite(duration) || duration < 1) {
    throw new Error("Harga atau durasi layanan tidak valid.");
  }

  return {
    service: { ...service.data, price, duration_minutes: duration },
    cleaner: cleaner.data,
  };
}

export function validateHomeDraft(draft: HomeDraft): string | null {
  if (draft.address.trim().length < 8) return "Masukkan alamat rumah yang lengkap.";
  if (!draft.dwelling.trim() || !draft.area.trim()) return "Lengkapi jenis hunian dan area yang dibersihkan.";
  const time = new Date(draft.scheduledAt).getTime();
  if (!Number.isFinite(time) || time <= Date.now()) return "Jadwal harus berada di masa mendatang.";
  return null;
}

export async function createHomeBooking(draft: HomeDraft) {
  const validation = validateHomeDraft(draft);
  if (validation) throw new Error(validation);

  const { data: { user }, error: authError } = await supabase.auth.getUser();
  if (authError || !user || user.id !== draft.userId) throw new Error("Sesi pengguna tidak valid.");

  const { data: profile, error: profileError } = await supabase
    .from("profiles").select("role").eq("id", user.id).single();

  if (profileError || !["customer", "user"].includes(profile?.role)) {
    throw new Error("Hanya customer yang dapat membuat pemesanan.");
  }

  // Muat harga dan ketersediaan terkini, bukan angka dari navigasi.
  const offer = await getHomeOffer(draft.serviceId, draft.cleanerId);
  if (offer.service.price !== draft.price || offer.service.duration_minutes !== draft.duration) {
    throw new Error("Harga atau durasi berubah. Kembali dan pilih layanan lagi.");
  }

  const notes = [
    "Jenis hunian: " + draft.dwelling,
    "Area kebersihan: " + draft.area.trim(),
    "Catatan: " + (draft.notes.trim() || "-"),
  ].join("\n");

  const { data, error } = await supabase.from("bookings").insert({
    user_id: user.id,
    cleaner_id: offer.cleaner.id,
    service_id: offer.service.id,
    scheduled_at: draft.scheduledAt,
    address: draft.address.trim(),
    notes,
    total_price: offer.service.price,
    status: "pending",
  }).select("id").single();

    if (error?.message.includes("bookings_no_overlap")) {
    throw new BookingScheduleConflictError();
    }

    if (error || !data) {
    throw new Error(
        error?.message || "Pemesanan tidak dapat disimpan."
    );
    }
  return { bookingId: String(data.id), offer };
}
