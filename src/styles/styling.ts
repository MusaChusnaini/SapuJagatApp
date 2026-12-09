import { StyleSheet } from "react-native";

// ===================================================
// 1. EXTERNAL STYLES (Dipakai oleh index.tsx - JANGAN DIUBAH)
// ===================================================
export const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: 20,
    justifyContent: "center",
    backgroundColor: "#f5f5f5",
  },
  title: {
    fontSize: 24,
    fontWeight: "bold",
    textAlign: "center",
    marginBottom: 5,
    color: "#333",
  },
  subtitle: {
    fontSize: 14,
    textAlign: "center",
    color: "#666",
    marginBottom: 25,
  },
  roleContainer: {
    flexDirection: "row",
    marginBottom: 20,
  },
  roleButton: {
    flex: 1,
    padding: 12,
    borderWidth: 1,
    borderColor: "#ccc",
    borderRadius: 8,
    alignItems: "center",
    marginHorizontal: 4,
    backgroundColor: "#fff",
  },
  roleActive: {
    backgroundColor: "#007AFF",
    borderColor: "#007AFF",
  },
  roleText: {
    color: "#333",
    fontWeight: "500",
  },
  roleTextActive: {
    color: "#fff",
    fontWeight: "bold",
  },
  inputGroup: {
    marginBottom: 15,
  },
  label: {
    marginBottom: 6,
    fontSize: 14,
    color: "#333",
    fontWeight: "500",
  },
  input: {
    borderWidth: 1,
    borderColor: "#ccc",
    padding: 12,
    borderRadius: 8,
    backgroundColor: "#fff",
    fontSize: 15,
  },
  loginButton: {
    backgroundColor: "#007AFF",
    padding: 15,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 10,
  },
  loginButtonclick: {
    backgroundColor: "#adb0b3",
    padding: 15,
    borderRadius: 8,
    alignItems: "center",
    marginTop: 10,
  },
  buttonText: {
    color: "#fff",
    fontWeight: "bold",
    fontSize: 16,
  },
  errorText: {
    color: "#d9534f",
    textAlign: "center",
    marginBottom: 10,
    fontSize: 13,
  },
  toggleButton: {
    backgroundColor: "#3498db",
    padding: 12,
    borderRadius: 8,
  },
});

// Contoh preset style object yang bisa dipanggil sebagai inline style
export const inlineTheme = {
  brandHighlight: {
    color: "#007AFF",
    fontWeight: "bold" as const,
  },
  cardShadow: {
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 2,
  },
};

// ===================================================
// 2. DASHBOARD STYLES & DYNAMIC THEME (Dipakai oleh UserDashboard)
// ===================================================
export const getDashboardTheme = (isDarkMode: boolean) => ({
  bg: isDarkMode ? "#121212" : "#F4F6F9",
  cardBg: isDarkMode ? "#1E1E1E" : "#FFFFFF",
  textPrimary: isDarkMode ? "#FFFFFF" : "#1A202C",
  textSecondary: isDarkMode ? "#A0AEC0" : "#718096",
  border: isDarkMode ? "#2D3748" : "#E2E8F0",
  buttonBg: "#007AFF",
});

export const dashboardStyles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  title: {
    fontSize: 22,
    fontWeight: "700",
    textAlign: "center",
    marginTop: 20,
    marginBottom: 4,
  },
  greetingText: {
    textAlign: "center",
    marginBottom: 16,
  },
  loader: {
    marginVertical: 40,
  },
  emptyText: {
    textAlign: "center",
  },
  card: {
    padding: 18,
    borderRadius: 12,
    borderWidth: 1,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 3,
  },
  cardHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 8,
  },
  cleanerName: {
    fontSize: 20,
    fontWeight: "700",
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "700",
    marginBottom: 16,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  badgeAvailable: {
    backgroundColor: "#F0FFF4",
  },
  badgeBusy: {
    backgroundColor: "#FFF5F5",
  },
  badgeText: {
    fontSize: 12,
    fontWeight: "700",
  },
  badgeTextAvailable: {
    color: "#38A169",
  },
  badgeTextBusy: {
    color: "#E53E3E",
  },
  divider: {
    height: 1,
    backgroundColor: "#E2E8F0",
    marginVertical: 12,
  },
  infoRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginVertical: 6,
  },
  infoLabel: {
    fontSize: 14,
  },
  infoValue: {
    fontSize: 14,
    fontWeight: "600",
  },
  hireButton: {
    width: "100%",
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 16,
  },
  hireButtonAvailable: {
    backgroundColor: "#38A169",
  },
  hireButtonDisabled: {
    backgroundColor: "#A0AEC0",
  },
  performanceGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginBottom: 12,
  },
  perfBox: {
    width: "48%",
    padding: 12,
    borderRadius: 8,
    marginBottom: 10,
  },
  perfLabel: {
    fontSize: 12,
    marginBottom: 4,
  },
  perfValue: {
    fontSize: 16,
    fontWeight: "700",
  },
  incomeValue: {
    color: "#38A169",
  },
  buttonActionContainer: {
    gap: 12,
    marginTop: 8,
  },
  actionButton: {
    width: "100%",
    paddingVertical: 14,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
  },
  logoutButton: {
    backgroundColor: "#E53E3E",
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "600",
  },
});
// ===================================================
// 3. CLEANER INFO PAGE STYLES (Dipakai oleh cleaner-info.tsx)
// ===================================================
export const cleanerInfoStyles = StyleSheet.create({
  container: {
    flex: 1,
  },
  scrollContent: {
    padding: 20,
    paddingBottom: 40,
  },
  headerRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 12,
    marginBottom: 20,
  },
  backButton: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    marginRight: 12,
  },
  backButtonText: {
    fontSize: 14,
    fontWeight: "600",
  },
  pageTitle: {
    fontSize: 20,
    fontWeight: "700",
  },
  profileCard: {
    padding: 20,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 16,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 6,
    elevation: 3,
  },
  avatarCircle: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: "#007AFF",
    alignItems: "center",
    justifyContent: "center",
    alignSelf: "center",
    marginBottom: 12,
  },
  avatarText: {
    color: "#FFFFFF",
    fontSize: 26,
    fontWeight: "700",
  },
  cleanerName: {
    fontSize: 22,
    fontWeight: "700",
    textAlign: "center",
    marginBottom: 6,
  },
  bioText: {
    fontSize: 14,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 14,
  },
  statusBadge: {
    alignSelf: "center",
    paddingHorizontal: 14,
    paddingVertical: 5,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 12,
    fontWeight: "700",
  },
  sectionCard: {
    padding: 18,
    borderRadius: 14,
    borderWidth: 1,
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 12,
  },
  detailRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 8,
  },
  detailLabel: {
    fontSize: 14,
  },
  detailValue: {
    fontSize: 15,
    fontWeight: "700",
  },
  priceHighlight: {
    fontSize: 17,
    fontWeight: "700",
    color: "#38A169",
  },
  divider: {
    height: 1,
    backgroundColor: "#E2E8F0",
    marginVertical: 4,
  },
  confirmButton: {
    width: "100%",
    paddingVertical: 16,
    borderRadius: 10,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#38A169",
  },
  confirmButtonDisabled: {
    backgroundColor: "#A0AEC0",
  },
  confirmButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
  datePickerButton: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 10,
    borderWidth: 1,
    marginTop: 6,
  },
  datePickerLabel: {
    fontSize: 14,
  },
  datePickerValue: {
    fontSize: 14,
    fontWeight: "700",
    color: "#007AFF",
  },
});
