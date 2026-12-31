"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { GoogleOAuthProvider } from "@react-oauth/google";
import {
  apiFetch,
  clearTokens,
  getAccessToken,
  getCachedUser,
  getRefreshToken,
  setCachedUser,
  setTokens,
} from "@/lib/apiClient";

export interface UserProfile {
  id: number;
  username: string;
  email: string;
  first_name: string;
  last_name: string;
  plan_tier: "FREE" | "PRO";
  ai_credits: number;
  target_band: string;
  is_verified: boolean;
  student_code?: string | null;
  date_joined?: string;
}

interface AuthContextValue {
  user: UserProfile | null;
  loading: boolean;
  refreshUser: () => Promise<void>;
  login: (email: string, password: string) => Promise<void>;
  register: (payload: {
    firstName: string;
    lastName: string;
    email: string;
    password: string;
    confirmPassword: string;
  }) => Promise<{ email: string; message: string }>;
  verifyOtp: (
    email: string,
    otp: string
  ) => Promise<{ student_code?: string; email?: string; message?: string }>;
  resendOtp: (email: string) => Promise<void>;
  startGoogleAuth: () => Promise<void>;
  loginWithGoogleCredential: (credential: string) => Promise<void>;
  completeGoogleAuth: (params: {
    code?: string;
    state?: string;
    error?: string;
  }) => Promise<void>;
  requestPasswordReset: (email: string) => Promise<string>;
  confirmPasswordReset: (payload: {
    email: string;
    studentCode: string;
    otp: string;
    password: string;
    confirmPassword: string;
  }) => Promise<string>;
  logout: () => Promise<void>;
  authModal: "login" | "signup" | "forgot-password" | null;
  openAuthModal: (mode?: "login" | "signup" | "forgot-password") => void;
  closeAuthModal: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [authModal, setAuthModal] = useState<"login" | "signup" | "forgot-password" | null>(null);

  const openAuthModal = useCallback((mode: "login" | "signup" | "forgot-password" = "login") => {
    setAuthModal(mode);
  }, []);

  const closeAuthModal = useCallback(() => {
    setAuthModal(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const token = getAccessToken();
    if (!token) {
      setCachedUser(null);
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const profile = await apiFetch<UserProfile>("/accounts/me/");
      setCachedUser(profile);
      setUser(profile);
    } catch {
      setCachedUser(null);
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    const token = getAccessToken();
    if (!token) {
      Promise.resolve().then(() => {
        if (active) setLoading(false);
      });
      return () => {
        active = false;
      };
    }

    const cached = getCachedUser<UserProfile>();
    if (cached) {
      Promise.resolve().then(() => {
        if (active) {
          setUser(cached);
          setLoading(false);
        }
      });
    }

    apiFetch<UserProfile>("/accounts/me/")
      .then((profile) => {
        setCachedUser(profile);
        if (active) setUser(profile);
      })
      .catch(() => {
        setCachedUser(null);
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const login = useCallback(
    async (identifier: string, password: string) => {
      const cleaned = identifier.trim();
      const payload = /^\d{4}$/.test(cleaned)
        ? { student_code: cleaned, password }
        : { email: cleaned.toLowerCase(), password };
      const tokens = await apiFetch<{
        access: string;
        refresh: string;
        user?: UserProfile;
      }>("/accounts/login/", {
        method: "POST",
        auth: false,
        body: JSON.stringify(payload),
      });
      setTokens(tokens.access, tokens.refresh);
      if (tokens.user) {
        setCachedUser(tokens.user);
        setUser(tokens.user);
        setLoading(false);
      } else {
        await refreshUser();
      }
    },
    [refreshUser]
  );

  const register = useCallback(
    async ({
      firstName,
      lastName,
      email,
      password,
      confirmPassword,
    }: {
      firstName: string;
      lastName: string;
      email: string;
      password: string;
      confirmPassword: string;
    }) => {
      return apiFetch<{ email: string; message: string }>("/accounts/signup/", {
        method: "POST",
        auth: false,
        body: JSON.stringify({
          first_name: firstName.trim(),
          last_name: lastName.trim(),
          email: email.trim().toLowerCase(),
          password,
          confirm_password: confirmPassword,
        }),
      });
    },
    []
  );

  const getGoogleRedirectUri = useCallback(() => {
    const origin =
      typeof window !== "undefined"
        ? window.location.origin
        : (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(
            /\/+$/,
            ""
          );
    return `${origin}/auth/google/callback`;
  }, []);

  const startGoogleAuth = useCallback(async () => {
    const redirectUri = getGoogleRedirectUri();
    const res = await apiFetch<{ auth_url: string }>(
      `/accounts/google/url/?redirect_uri=${encodeURIComponent(redirectUri)}`,
      { auth: false }
    );
    window.location.assign(res.auth_url);
  }, [getGoogleRedirectUri]);

  const loginWithGoogleCredential = useCallback(async (credential: string) => {
    const res = await apiFetch<{
      access: string;
      refresh: string;
      user: UserProfile;
    }>("/accounts/google-auth/", {
      method: "POST",
      auth: false,
      body: JSON.stringify({ credential }),
    });
    setTokens(res.access, res.refresh);
    setCachedUser(res.user);
    setUser(res.user);
  }, []);

  const completeGoogleAuth = useCallback(
    async (params: { code?: string; state?: string; error?: string }) => {
      const res = await apiFetch<{
        access: string;
        refresh: string;
        user: UserProfile;
      }>("/accounts/google/callback/", {
        method: "POST",
        auth: false,
        body: JSON.stringify({
          ...params,
          redirect_uri: getGoogleRedirectUri(),
        }),
      });
      setTokens(res.access, res.refresh);
      setCachedUser(res.user);
      setUser(res.user);
    },
    [getGoogleRedirectUri]
  );

  const requestPasswordReset = useCallback(async (email: string) => {
    const res = await apiFetch<{ detail: string }>("/accounts/password-reset/", {
      method: "POST",
      auth: false,
      body: JSON.stringify({ email: email.trim().toLowerCase() }),
    });
    return res.detail;
  }, []);

  const confirmPasswordReset = useCallback(
    async (payload: {
      email: string;
      studentCode: string;
      otp: string;
      password: string;
      confirmPassword: string;
    }) => {
      const res = await apiFetch<{ detail: string }>(
        "/accounts/password-reset/confirm/",
        {
          method: "POST",
          auth: false,
          body: JSON.stringify({
            email: payload.email.trim().toLowerCase(),
            student_code: payload.studentCode.trim(),
            otp: payload.otp,
            password: payload.password,
            confirm_password: payload.confirmPassword,
          }),
        }
      );
      return res.detail;
    },
    []
  );

  const verifyOtp = useCallback(async (email: string, otp: string) => {
    const res = await apiFetch<{
      valid: boolean;
      requires_login?: boolean;
      student_code?: string;
      email?: string;
      message?: string;
      access?: string;
      refresh?: string;
      user?: UserProfile;
    }>("/accounts/verify-otp/", {
      method: "POST",
      auth: false,
      body: JSON.stringify({ email, otp }),
    });
    if (res.access && res.refresh && res.user && !res.requires_login) {
      setTokens(res.access, res.refresh);
      setCachedUser(res.user);
      setUser(res.user);
    }
    return {
      student_code: res.student_code,
      email: res.email || email,
      message: res.message,
    };
  }, []);

  const resendOtp = useCallback(async (email: string) => {
    await apiFetch("/accounts/resend-otp/", {
      method: "POST",
      auth: false,
      body: JSON.stringify({ email }),
    });
  }, []);

  const logout = useCallback(async () => {
    const refresh = getRefreshToken();
    try {
      if (getAccessToken()) {
        await apiFetch("/accounts/logout/", {
          method: "POST",
          body: JSON.stringify({ refresh }),
        });
      }
    } catch {
      // Ignore network errors during logout
    } finally {
      clearTokens();
      setUser(null);
      setAuthModal(null);
    }
  }, []);

  const googleClientId = (process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || "").trim();
  const providerTree = (
    <AuthContext.Provider
      value={{
        user,
        loading,
        refreshUser,
        login,
        register,
        verifyOtp,
        resendOtp,
        startGoogleAuth,
        loginWithGoogleCredential,
        completeGoogleAuth,
        requestPasswordReset,
        confirmPasswordReset,
        logout,
        authModal: user ? null : authModal,
        openAuthModal,
        closeAuthModal,
      }}
    >
      {children}
    </AuthContext.Provider>
  );

  return googleClientId ? (
    <GoogleOAuthProvider clientId={googleClientId}>{providerTree}</GoogleOAuthProvider>
  ) : (
    providerTree
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside AuthProvider.");
  return ctx;
}

const RETURN_URL_KEY = "bandora_return_url";

export function isSafeInternalPath(path: string | null): path is string {
  return Boolean(path && path.startsWith("/") && !path.startsWith("//"));
}

export function saveReturnUrl(url: string) {
  if (typeof window === "undefined" || !isSafeInternalPath(url)) return;
  sessionStorage.setItem(RETURN_URL_KEY, url);
}

export function peekReturnUrl(): string | null {
  if (typeof window === "undefined") return null;
  const param = new URLSearchParams(window.location.search).get("next");
  if (isSafeInternalPath(param)) return param;
  const stored = sessionStorage.getItem(RETURN_URL_KEY);
  return isSafeInternalPath(stored) ? stored : null;
}

export function consumeReturnUrl(): string | null {
  if (typeof window === "undefined") return null;
  const target = peekReturnUrl();
  sessionStorage.removeItem(RETURN_URL_KEY);
  return target;
}

export function RequireAuth({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && !user) {
      const currentPath =
        typeof window !== "undefined" ? window.location.pathname : "";
      if (currentPath) saveReturnUrl(currentPath);
      const nextParam = currentPath
        ? `?next=${encodeURIComponent(currentPath)}`
        : "";
      router.replace(`/signup${nextParam}`);
    }
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="flex min-h-[50vh] items-center justify-center text-sm text-muted">
        Loading your workspace...
      </div>
    );
  }

  return <>{children}</>;
}

export function RedirectAuthenticatedToDashboard() {
  const { user, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading && user) {
      router.replace("/dashboard");
    }
  }, [loading, user, router]);

  return null;
}
