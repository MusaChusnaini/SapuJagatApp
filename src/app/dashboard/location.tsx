import * as Location from "expo-location";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

export default function DashboardLocation() {
  const [location, setLocation] = useState<Location.LocationObject | null>(
    null,
  );

  async function getLocation() {
    const { status } = await Location.requestForegroundPermissionsAsync();
    if (status !== "granted") {
      alert("Permission lokasi ditolak");
      return;
    }
    const current = await Location.getCurrentPositionAsync({});
    setLocation(current);
  }

  return (
    <View style={styles.container}>
      <Text style={styles.title}>Lokasi Hunian</Text>
      <Pressable style={styles.button} onPress={getLocation}>
        <Text style={styles.buttonText}>Ambil Lokasi</Text>
      </Pressable>

      {location && (
        <View style={styles.result}>
          <Text style={styles.label}>Latitude</Text>
          <Text style={styles.value}>{location.coords.latitude}</Text>
          <Text style={styles.label}>Longitude</Text>
          <Text style={styles.value}>{location.coords.longitude}</Text>
          <Text style={styles.label}>Accuracy</Text>
          <Text style={styles.value}>{location.coords.accuracy} meter</Text>
        </View>
      )}
    </View>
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
  result: {
    marginTop: 20,
    padding: 16,
    backgroundColor: "#e8e8e8",
    borderRadius: 10,
  },
  label: { fontSize: 12, color: "#666", marginTop: 6 },
  value: { fontSize: 16, fontWeight: "bold" },
});
