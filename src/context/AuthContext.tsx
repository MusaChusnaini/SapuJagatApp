import type { Session } from "@supabase/supabase-js";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  useRef,
  type ReactNode,
} from "react";
import { useNotificationLogic } from "@/hooks/useNotificationLogic";
import { registerDevicePushToken, unregisterStoredPushToken,} from "@/services/pushRegistrationService";
import { AppState, Platform } from "react-native";
import { supabase } from "../../lib/supabase";

export type AppRole = "customer" | "cleaner";

export type CleanerApplicationStatus =
  | "pending"
  | "approved"
  | "rejected"
  | null;
  
interface AuthProfile {
  id: string;
  full_name: string | null;
  role: AppRole;
  cleanerApplicationStatus: CleanerApplicationStatus;
}

interface ProfileResult {
  userId: string;
  profile: AuthProfile | null;
  error: string | null;
}

interface AuthContextValue {
  session: Session | null;
  profile: AuthProfile | null;
  loading: boolean;
  profileError: string | null;
  retryProfile: () => void;
  signOut: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(
  undefined,
);

export function AuthProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [session, setSession] = useState<Session | null>(null);
  const [initializing, setInitializing] = useState(true);

  const [result, setResult] =
    useState<ProfileResult | null>(null);

  const [retryCount, setRetryCount] = useState(0);

  const { setupExpoPushNotification } =
  useNotificationLogic();

  const registrationTask = useRef<Promise<void> | null>(null);

  const signingOut = useRef(false);
  // Pantau perubahan sesi autentikasi.
  // INITIAL_SESSION memulihkan sesi dari SecureStore.
  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (_event, nextSession) => {
        setSession(nextSession);

        if (!nextSession) {
          setResult(null);
        }

        setInitializing(false);
      },
    );

    return () => subscription.unsubscribe();
  }, []);

  // Refresh token saat aplikasi Android/iOS aktif.
  useEffect(() => {
    if (Platform.OS === "web") return;

    const updateRefresh = (state: string) => {
      if (state === "active") {
        supabase.auth.startAutoRefresh();
      } else {
        supabase.auth.stopAutoRefresh();
      }
    };

    updateRefresh(AppState.currentState ?? "unknown");

    const subscription = AppState.addEventListener(
      "change",
      updateRefresh,
    );

    return () => {
      subscription.remove();
      supabase.auth.stopAutoRefresh();
    };
  }, []);

  const userId = session?.user.id;

  // Mengambil role berdasarkan ID akun yang login.
  useEffect(() => {
    if (!userId) return;

    let active = true;

    async function loadProfile(id: string) {
      try {
        const { data, error } = await supabase
          .from("profiles")
          .select("id, full_name, role")
          .eq("id", id)
          .single();

        if (error || !data) {
          throw new Error("Profil tidak dapat dimuat.");
        }

        const role: AppRole | null =
          data.role === "cleaner"
            ? "cleaner"
            : data.role === "customer" ||
                data.role === "user"
              ? "customer"
              : null;

        if (!role) {
          throw new Error("Role akun tidak valid.");
        }

        const {
            data: application,
            error: applicationError,
        } = await supabase
            .from("cleaner_applications")
            .select("status")
            .eq("profile_id", id)
            .maybeSingle();

            if (applicationError) {
            throw new Error(
                "Status pengajuan cleaner tidak dapat dimuat."
            );
        }

            const cleanerApplicationStatus = application?.status ?? null;

            if (
            cleanerApplicationStatus !== null &&
            cleanerApplicationStatus !== "pending" &&
            cleanerApplicationStatus !== "approved" &&
            cleanerApplicationStatus !== "rejected"
            ) {
            throw new Error("Status verifikasi tidak valid.");
        }

        if (active) {
          setResult({
            userId: id,
            profile: {
              id: data.id,
              full_name: data.full_name,
              role,
              cleanerApplicationStatus,
            },
            error: null,
          });
        }
      } catch (error) {
        if (active) {
          setResult({
            userId: id,
            profile: null,
            error:
              error instanceof Error
                ? error.message
                : "Gagal memuat profil.",
          });
        }
      }
    }

    void loadProfile(userId);

    return () => {
      active = false;
    };
  }, [userId, retryCount]);

  const currentResult =
    result?.userId === userId ? result : null;

  const profile = currentResult?.profile ?? null;

  useEffect(() => {
    if (!userId || !profile || Platform.OS === "web") {
        return;
    }

    let active = true;
    const currentUserId = userId;

    async function syncPushToken() {
        try {
        const token =
            await setupExpoPushNotification();

        if (!active || !token || signingOut.current) {
            return;
        }

        const task = registerDevicePushToken(
            token,
            currentUserId
        );

        registrationTask.current = task;

        try {
            await task;
            console.log("[Push] Registrasi perangkat berhasil.");
        } finally {
            if (registrationTask.current === task) {
            registrationTask.current = null;
            }
        }
        } catch (error) {
        console.warn(
            "[Push] Registrasi perangkat gagal.",
            error instanceof Error ? error.message : ""
        );
        }
    }

    void syncPushToken();

    return () => {
        active = false;
    };
    }, [
    userId,
    profile?.id,
    setupExpoPushNotification,
    ]);

  const loading =
    initializing || (!!userId && !currentResult);

  // Mengulang pengambilan profil jika terjadi kegagalan.
  function retryProfile() {
    setResult(null);
    setRetryCount((prev) => prev + 1);
  }

  // Menghapus sesi pada perangkat saat ini.
    async function signOut() {
    signingOut.current = true;

    try {
        try {
        await registrationTask.current;
        } catch {
        // Logout tetap dilanjutkan.
        }

        try {
        await unregisterStoredPushToken();
        } catch {
        console.warn(
            "[Push] Token perangkat belum berhasil dilepas."
        );
        }

        const { error } = await supabase.auth.signOut({
        scope: "local",
        });

        if (error) throw error;
    } finally {
        signingOut.current = false;
    }
}
  return (
    <AuthContext.Provider
      value={{
        session,
        profile,
        loading,
        profileError: currentResult?.error ?? null,
        retryProfile,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth harus berada di dalam AuthProvider.",
    );
  }

  return context;
}
