import * as Calendar from "expo-calendar/legacy";
import * as Location from "expo-location";

// Ambil alamat perangkat. Return null jika permission ditolak / gagal.
export async function getCurrentAddress(): Promise<string | null> {
  try {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") return null;

    const pos = await Location.getCurrentPositionAsync({
      accuracy: Location.Accuracy.Balanced,
    });
    const { latitude, longitude } = pos.coords;

    const [place] = await Location.reverseGeocodeAsync({ latitude, longitude });
    if (place) {
      const parts = [place.street, place.district, place.city, place.region]
        .filter(Boolean)
        .join(", ");
      if (parts) return parts;
    }
    // fallback: koordinat mentah
    return `${latitude.toFixed(5)}, ${longitude.toFixed(5)}`;
  } catch {
    return null;
  }
}

// Tambah jadwal ke kalender perangkat. Return true jika berhasil.
export async function addBookingToCalendar(params: {
  cleanerName: string;
  address: string;
  startDate: Date;
  durationMinutes?: number;
}): Promise<boolean> {
  try {
    const { status } = await Calendar.requestCalendarPermissionsAsync();
    if (status !== "granted") return false;

    const calendars = await Calendar.getCalendarsAsync(
      Calendar.EntityTypes.EVENT,
    );
    const target = calendars.find((c) => c.allowsModifications) ?? calendars[0];
    if (!target) return false;

    const end = new Date(params.startDate.getTime() + (params.durationMinutes ?? 60) * 60 * 1000);
    await Calendar.createEventAsync(target.id, {
      title: `SapuJagat: Permintaan kebersihan rumah - ${params.cleanerName}`,
      startDate: params.startDate,
      endDate: end,
      location: params.address,
      notes: "Periksa status konfirmasi pesanan di SapuJagat sebelum jadwal.",
    });
    return true;
  } catch {
    return false;
  }
}
