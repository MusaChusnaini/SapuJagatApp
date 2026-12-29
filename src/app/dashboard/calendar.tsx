import * as Calendar from "expo-calendar/legacy";
import { useState } from "react";
import { Pressable, StyleSheet, Text } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

export default function DashboardCalendar() {
  const [message, setMessage] = useState("");

  async function addEvent() {
    const { status } = await Calendar.requestCalendarPermissionsAsync();
    if (status !== "granted") {
      setMessage("Permission kalender ditolak");
      return;
    }

    const calendars = await Calendar.getCalendarsAsync(
      Calendar.EntityTypes.EVENT,
    );
    const target = calendars.find((c) => c.allowsModifications) ?? calendars[0];

    if (!target) {
      setMessage("Tidak ada kalender yang tersedia di perangkat");
      return;
    }

    const start = new Date();
    start.setDate(start.getDate() + 1);
    start.setHours(8, 0, 0, 0);
    const end = new Date(start.getTime() + 2 * 60 * 60 * 1000);

    await Calendar.createEventAsync(target.id, {
      title: "Uji jadwal kebersihan rumah SapuJagat",
      startDate: start,
      endDate: end,
      
      notes: "Contoh pengujian kalender (bukan booking nyata)",
    });

    setMessage(`Event berhasil dibuat di kalender "${target.title}"`);
  }

  return (
    <SafeAreaView style={styles.container}>
      <Text style={styles.title}>Uji Kalender Rumah</Text>
      <Pressable style={styles.button} onPress={addEvent}>
        <Text style={styles.buttonText}>Tambah ke Kalender</Text>
      </Pressable>
      {message !== "" && <Text style={styles.message}>{message}</Text>}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: 20 },
  title: { fontSize: 24, fontWeight: "bold", marginBottom: 16 },
  button: {
    backgroundColor: "#222",
    padding: 14,
    borderRadius: 10,
    alignItems: "center",
  },
  buttonText: { color: "#fff", fontWeight: "600" },
  message: { marginTop: 16 },
});
