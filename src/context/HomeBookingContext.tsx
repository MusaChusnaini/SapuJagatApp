import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { useAuth } from "./AuthContext";

export interface HomeDraft {
  userId: string;
  serviceId: string;
  cleanerId: string;
  serviceName: string;
  cleanerName: string;
  price: number;
  duration: number;
  address: string;
  dwelling: string;
  area: string;
  notes: string;
  scheduledAt: string;
}

interface HomeBookingValue {
  draft: HomeDraft | null;
  setDraft: (draft: HomeDraft | null) => void;
}

const HomeBookingContext = createContext<HomeBookingValue | undefined>(undefined);

export function HomeBookingProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const userId = session?.user.id;
  const [draft, setDraft] = useState<HomeDraft | null>(null);

  useEffect(() => {
    setDraft((prev) => prev?.userId === userId ? prev : null);
  }, [userId]);

  return (
    <HomeBookingContext.Provider value={{
      draft: draft?.userId === userId ? draft : null,
      setDraft,
    }}>
      {children}
    </HomeBookingContext.Provider>
  );
}

export function useHomeBooking() {
  const value = useContext(HomeBookingContext);
  if (!value) throw new Error("HomeBookingProvider belum dipasang.");
  return value;
}
