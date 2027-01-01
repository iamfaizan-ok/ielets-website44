import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import {
  adminLogin,
  adminLogout,
  clearAdminSession,
  createStudent,
  fetchAdminMe,
  fetchStudents,
  getStoredAccessToken,
  getStoredAdminUser,
  patchStudent,
  recordStudentPayment,
  removeStudent,
  saveAdminSession,
  setUnauthorizedHandler,
  toggleStudentAttendance,
  type AdminUser,
} from "../api/adminApi";
import type { AdminStudent } from "../data/adminData";

export type ShiftFilter = "All" | "Morning" | "Evening";
const SHIFT_STORAGE_KEY = "prime_admin_shift_filter";

function readStoredShiftFilter(): ShiftFilter {
  try {
    const raw = window.localStorage.getItem(SHIFT_STORAGE_KEY);
    if (raw === "Morning" || raw === "Evening" || raw === "All") return raw;
  } catch {
    // ignore storage errors
  }
  return "All";
}

interface AdminContextValue {
  user: AdminUser | null;
  authChecked: boolean;
  loading: boolean;
  apiError: string | null;
  clearApiError: () => void;
  students: AdminStudent[];
  shiftFilter: ShiftFilter;
  setShiftFilter: (shift: ShiftFilter) => void;
  login: (username: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  refreshStudents: () => Promise<void>;
  addStudent: (payload: {
    name: string;
    studentId: string;
    course: string;
    shift: "Morning" | "Evening";
  }) => Promise<void>;
  updateStudent: (
    id: number,
    payload: {
      name: string;
      studentId: string;
      course: string;
      shift: "Morning" | "Evening";
    },
  ) => Promise<void>;
  deleteStudent: (id: number) => Promise<void>;
  addPayment: (id: number, amount: number, note?: string) => Promise<void>;
  toggleAttendance: (id: number, dayIndex: number) => Promise<void>;
}

const AdminContext = createContext<AdminContextValue | null>(null);

export function AdminProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AdminUser | null>(() => getStoredAdminUser());
  const [authChecked, setAuthChecked] = useState(() =>
    Boolean(getStoredAccessToken() && getStoredAdminUser()),
  );
  const [loading, setLoading] = useState(false);
  const [apiError, setApiError] = useState<string | null>(null);
  const [students, setStudents] = useState<AdminStudent[]>([]);
  const [shiftFilter, setShiftFilterState] = useState<ShiftFilter>(() => readStoredShiftFilter());

  const setShiftFilter = useCallback((next: ShiftFilter) => {
    setShiftFilterState(next);
    try {
      window.localStorage.setItem(SHIFT_STORAGE_KEY, next);
    } catch {
      // ignore storage errors
    }
  }, []);

  const clearApiError = useCallback(() => setApiError(null), []);

  useEffect(() => {
    if (!apiError) return;
    const timer = window.setTimeout(() => setApiError(null), 5000);
    return () => window.clearTimeout(timer);
  }, [apiError]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
      setStudents([]);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const refreshStudents = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchStudents(shiftFilter, { force: true });
      setStudents(list);
    } catch (err) {
      setApiError(err instanceof Error ? err.message : "Failed to load students.");
    } finally {
      setLoading(false);
    }
  }, [shiftFilter]);

  useEffect(() => {
    let active = true;
    async function bootstrap() {
      const token = getStoredAccessToken();
      if (!token) {
        if (active) {
          setUser(null);
          setAuthChecked(true);
        }
        return;
      }
      try {
        const me = await fetchAdminMe();
        if (!active) return;
        setUser(me);
      } catch {
        if (active) {
          clearAdminSession();
          setUser(null);
          setStudents([]);
        }
      } finally {
        if (active) setAuthChecked(true);
      }
    }
    bootstrap();
    return () => {
      active = false;
    };
  }, []);

  const userId = user?.id ?? null;

  useEffect(() => {
    if (!userId) return;
    let active = true;
    setLoading(true);
    fetchStudents(shiftFilter)
      .then((list) => {
        if (active) setStudents(list);
      })
      .catch((err) => {
        if (active) {
          setApiError(err instanceof Error ? err.message : "Failed to load students.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [userId, shiftFilter]);

  async function login(username: string, password: string) {
    const session = await adminLogin(username, password);
    saveAdminSession(session);
    setUser(session.user);
  }

  async function logout() {
    await adminLogout();
    setUser(null);
    setStudents([]);
  }

  useEffect(() => {
    if (!user) return;
    const IDLE_MS = 30 * 60 * 1000;
    let timer = window.setTimeout(() => {
      void logout().then(() => {
        setApiError("Session expired due to 30 minutes of inactivity. Please sign in again.");
      });
    }, IDLE_MS);

    const resetTimer = () => {
      window.clearTimeout(timer);
      timer = window.setTimeout(() => {
        void logout().then(() => {
          setApiError("Session expired due to 30 minutes of inactivity. Please sign in again.");
        });
      }, IDLE_MS);
    };

    const events = ["mousemove", "keydown", "click", "scroll"] as const;
    events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    return () => {
      window.clearTimeout(timer);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
    };
  }, [user]);

  async function addStudent(payload: {
    name: string;
    studentId: string;
    course: string;
    shift: "Morning" | "Evening";
  }) {
    try {
      const created = await createStudent(payload);
      if (shiftFilter === "All" || (created.shift || "Morning") === shiftFilter) {
        setStudents((prev) => [created, ...prev]);
      }
    } catch (err) {
      setApiError(err instanceof Error ? err.message : "Failed to add student.");
      throw err;
    }
  }

  async function updateStudent(
    id: number,
    payload: {
      name: string;
      studentId: string;
      course: string;
      shift: "Morning" | "Evening";
    },
  ) {
    try {
      const updated = await patchStudent(id, payload);
      setStudents((prev) => {
        if (shiftFilter !== "All" && (updated.shift || "Morning") !== shiftFilter) {
          return prev.filter((s) => s.id !== id);
        }
        return prev.map((s) => (s.id === id ? updated : s));
      });
    } catch (err) {
      setApiError(err instanceof Error ? err.message : "Failed to update student.");
      throw err;
    }
  }

  async function deleteStudent(id: number) {
    try {
      await removeStudent(id);
      setStudents((prev) => prev.filter((s) => s.id !== id));
    } catch (err) {
      setApiError(err instanceof Error ? err.message : "Failed to delete student.");
      throw err;
    }
  }

  async function addPayment(id: number, amount: number, note = "") {
    try {
      const updated = await recordStudentPayment(id, amount, note);
      setStudents((prev) => prev.map((s) => (s.id === id ? updated : s)));
    } catch (err) {
      setApiError(err instanceof Error ? err.message : "Failed to record payment.");
      throw err;
    }
  }

  async function toggleAttendance(id: number, dayIndex: number) {
    try {
      const updated = await toggleStudentAttendance(id, dayIndex);
      setStudents((prev) => prev.map((s) => (s.id === id ? updated : s)));
    } catch (err) {
      setApiError(
        err instanceof Error ? err.message : "Failed to update attendance.",
      );
      throw err;
    }
  }

  return (
    <AdminContext.Provider
      value={{
        user,
        authChecked,
        loading,
        apiError,
        clearApiError,
        students,
        shiftFilter,
        setShiftFilter,
        login,
        logout,
        refreshStudents,
        addStudent,
        updateStudent,
        deleteStudent,
        addPayment,
        toggleAttendance,
      }}
    >
      {children}
    </AdminContext.Provider>
  );
}

export function useAdmin() {
  const ctx = useContext(AdminContext);
  if (!ctx) throw new Error("useAdmin must be used inside AdminProvider");
  return ctx;
}
