import type { AdminStudent } from "../data/adminData";

const ENV_ADMIN_API_BASE = (
  import.meta.env.VITE_ADMIN_API_URL as string | undefined
)?.replace(/\/+$/, "");

function resolveAdminApiBase(): string {
  if (
    typeof window !== "undefined" &&
    window.location.hostname.endsWith(".vercel.app")
  ) {
    return "/api/admin-bac";
  }
  if (ENV_ADMIN_API_BASE) return ENV_ADMIN_API_BASE;
  if (import.meta.env.DEV) {
    return "/api/admin-bac";
  }
  return "http://127.0.0.1:8000/api/admin-bac";
}

export const ADMIN_API_BASE = resolveAdminApiBase();

const ACCESS_KEY = "prime_admin_access";
const REFRESH_KEY = "prime_admin_refresh";
const USER_KEY = "prime_admin_user";

export interface AdminUser {
  id: number;
  username: string;
  email: string;
  full_name: string;
  is_staff: boolean;
}

export interface AdminAuthSession {
  access: string;
  refresh: string;
  user: AdminUser;
}

let unauthorizedHandler: (() => void) | null = null;

export function setUnauthorizedHandler(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

export function getStoredAccessToken(): string | null {
  return sessionStorage.getItem(ACCESS_KEY);
}

export function getStoredRefreshToken(): string | null {
  return sessionStorage.getItem(REFRESH_KEY);
}

export function getStoredAdminUser(): AdminUser | null {
  const raw = sessionStorage.getItem(USER_KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AdminUser;
  } catch {
    return null;
  }
}

export function saveAdminSession(session: AdminAuthSession) {
  sessionStorage.setItem(ACCESS_KEY, session.access);
  sessionStorage.setItem(REFRESH_KEY, session.refresh);
  sessionStorage.setItem(USER_KEY, JSON.stringify(session.user));
}

export function clearAdminSession() {
  sessionStorage.removeItem(ACCESS_KEY);
  sessionStorage.removeItem(REFRESH_KEY);
  sessionStorage.removeItem(USER_KEY);
  invalidateAdminCache();
}

const ADMIN_GET_TTL_MS = 15_000;
const adminGetCache = new Map<string, { expiresAt: number; data: unknown }>();
const adminInFlight = new Map<string, Promise<unknown>>();

export function invalidateAdminCache(prefix?: string) {
  if (!prefix) {
    adminGetCache.clear();
    adminInFlight.clear();
    return;
  }
  for (const key of adminGetCache.keys()) {
    if (key.startsWith(prefix)) adminGetCache.delete(key);
  }
}

async function cachedGet<T>(
  key: string,
  fetcher: () => Promise<T>,
  { force = false }: { force?: boolean } = {},
): Promise<T> {
  const now = Date.now();
  if (!force) {
    const hit = adminGetCache.get(key);
    if (hit && hit.expiresAt > now) {
      return hit.data as T;
    }
    const pending = adminInFlight.get(key);
    if (pending) {
      return pending as Promise<T>;
    }
  }
  const promise = fetcher()
    .then((data) => {
      adminGetCache.set(key, { expiresAt: Date.now() + ADMIN_GET_TTL_MS, data });
      return data;
    })
    .finally(() => {
      adminInFlight.delete(key);
    });
  adminInFlight.set(key, promise);
  return promise;
}

async function apiRequest<T>(
  path: string,
  options: RequestInit = {},
  { auth = true }: { auth?: boolean } = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  if (!headers.has("Content-Type") && options.body) {
    headers.set("Content-Type", "application/json");
  }
  if (auth) {
    const token = getStoredAccessToken();
    if (token) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  let response: Response;
  try {
    response = await fetch(`${ADMIN_API_BASE}${path}`, {
      ...options,
      credentials: options.credentials ?? "include",
      cache: options.cache ?? "no-store",
      signal: options.signal ?? AbortSignal.timeout(65_000),
      headers,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new Error(
        "Request timed out. The server may be waking up — please try again.",
      );
    }
    throw new Error(
      "Unable to reach the admin backend server. Please verify Django is running.",
    );
  }

  if (auth && (response.status === 401 || response.status === 403)) {
    clearAdminSession();
    unauthorizedHandler?.();
  }

  if (response.status === 204) {
    return undefined as T;
  }

  let data: unknown = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const detail =
      data && typeof data === "object" && "detail" in data
        ? String((data as { detail: unknown }).detail)
        : `Request failed (${response.status})`;
    if (response.status === 429) {
      const retryAfter = response.headers.get("Retry-After");
      const suffix = retryAfter && !detail.includes(retryAfter) ? ` (Retry in ${retryAfter}s)` : "";
      throw new Error(`${detail}${suffix}`);
    }
    throw new Error(detail);
  }

  return data as T;
}

const LOGIN_TIMEOUT_MS = 12_000;

export async function adminLogin(username: string, password: string) {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), LOGIN_TIMEOUT_MS);
  const startedAt = performance.now();
  try {
    const res = await apiRequest<AdminAuthSession>(
      "/auth/login/",
      {
        method: "POST",
        signal: controller.signal,
        body: JSON.stringify({ username: username.trim(), password }),
      },
      { auth: false },
    );
    if (import.meta.env.DEV) {
      console.info(
        `[AdminAuth] login_ms=${Math.round(performance.now() - startedAt)}`,
      );
    }
    return res;
  } catch (err) {
    if (controller.signal.aborted) {
      throw new Error(
        "Sign-in timed out after 12s. The server may be waking up — please tap Sign In again.",
      );
    }
    throw err;
  } finally {
    window.clearTimeout(timer);
  }
}

export async function adminLogout() {
  const refresh = getStoredRefreshToken();
  try {
    if (getStoredAccessToken()) {
      await apiRequest<void>("/auth/logout/", {
        method: "POST",
        body: JSON.stringify({ refresh: refresh ?? "" }),
      });
    }
  } finally {
    clearAdminSession();
  }
}

export function fetchAdminMe() {
  return apiRequest<AdminUser>("/auth/me/");
}

export async function fetchStudents(
  shift?: "All" | "Morning" | "Evening",
  options?: { force?: boolean },
): Promise<AdminStudent[]> {
  const qs =
    shift === "Morning" || shift === "Evening"
      ? `?shift=${shift.toLowerCase()}`
      : "";
  const path = `/all-students/${qs}`;
  return cachedGet(
    path,
    async () => {
      const data = await apiRequest<{ students: AdminStudent[] }>(path);
      return data.students;
    },
    options,
  );
}

export async function createStudent(payload: {
  name: string;
  studentId: string;
  course: string;
  shift: "Morning" | "Evening";
}) {
  const res = await apiRequest<AdminStudent>("/all-students/", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  invalidateAdminCache("/all-students/");
  return res;
}

export async function patchStudent(
  id: number,
  payload: {
    name: string;
    studentId: string;
    course: string;
    shift: "Morning" | "Evening";
  },
) {
  const res = await apiRequest<AdminStudent>(`/all-students/${id}/`, {
    method: "PATCH",
    body: JSON.stringify(payload),
  });
  invalidateAdminCache("/all-students/");
  return res;
}

export async function removeStudent(id: number, confirmPassword?: string) {
  await apiRequest<void>(`/all-students/${id}/`, {
    method: "DELETE",
    body: confirmPassword ? JSON.stringify({ confirm_password: confirmPassword }) : undefined,
  });
  invalidateAdminCache("/all-students/");
}

export async function passOutStudent(
  id: number,
  payload: { graduated_at?: string; notes?: string },
): Promise<{ detail: string; student: AdminStudent }> {
  const res = await apiRequest<{ detail: string; student: AdminStudent }>(
    `/all-students/${id}/pass-out/`,
    {
      method: "POST",
      body: JSON.stringify(payload),
    },
  );
  invalidateAdminCache("/all-students/");
  return res;
}

export async function restoreAlumniStudent(
  id: number,
): Promise<{ detail: string; new_student_id: string; student: AdminStudent }> {
  const res = await apiRequest<{ detail: string; new_student_id: string; student: AdminStudent }>(
    `/all-students/${id}/restore/`,
    {
      method: "POST",
    },
  );
  invalidateAdminCache("/all-students/");
  return res;
}

export interface AlumniReportResponse {
  kpis: {
    total_alumni: number;
    selected_year: number;
    selected_year_count: number;
    selected_month_count: number;
  };
  date_basis: "graduated_at" | "enrolled_at";
  monthly_breakdown: Array<{ month: number; label: string; count: number }>;
  available_years: number[];
  available_courses: string[];
  alumni: AdminStudent[];
}

export interface AlumniFilterParams {
  year?: number | "";
  months?: number[];
  course?: string;
  date_basis?: "graduated_at" | "enrolled_at";
  search?: string;
}

function buildAlumniQuery(params: AlumniFilterParams): string {
  const qs = new URLSearchParams();
  if (params.year) qs.set("year", String(params.year));
  if (params.months && params.months.length > 0) {
    qs.set("months", params.months.join(","));
  }
  if (params.course && params.course !== "All") qs.set("course", params.course);
  if (params.date_basis) qs.set("date_basis", params.date_basis);
  if (params.search?.trim()) qs.set("search", params.search.trim());
  const str = qs.toString();
  return str ? `?${str}` : "";
}

export function fetchAlumniReport(
  params: AlumniFilterParams = {},
): Promise<AlumniReportResponse> {
  return apiRequest<AlumniReportResponse>(`/all-students/alumni/${buildAlumniQuery(params)}`);
}

export async function downloadAlumniExport(
  format: "csv" | "xlsx" | "pdf",
  params: AlumniFilterParams = {},
): Promise<void> {
  const qs = new URLSearchParams(buildAlumniQuery(params).replace(/^\?/, ""));
  qs.set("export_format", format);
  const access = getStoredAccessToken();
  const headers = new Headers();
  if (access) headers.set("Authorization", `Bearer ${access}`);
  const res = await fetch(`${ADMIN_API_BASE}/all-students/alumni/export/?${qs.toString()}`, {
    method: "GET",
    headers,
    credentials: "include",
  });
  if (!res.ok) {
    throw new Error(`Export failed (${res.status}).`);
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `student-alumni-${new Date().toISOString().slice(0, 10)}.${format}`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function recordStudentPayment(
  studentId: number,
  amount: number,
  note = "",
): Promise<AdminStudent> {
  const data = await apiRequest<{ student: AdminStudent }>("/finance/payments/", {
    method: "POST",
    body: JSON.stringify({ student_id: studentId, amount, note }),
  });
  invalidateAdminCache("/all-students/");
  return data.student;
}

export async function toggleStudentAttendance(
  studentId: number,
  dayIndex: number,
): Promise<AdminStudent> {
  const data = await apiRequest<{ student: AdminStudent }>("/attendance/toggle/", {
    method: "POST",
    body: JSON.stringify({ student_id: studentId, day_index: dayIndex }),
  });
  invalidateAdminCache("/all-students/");
  return data.student;
}

export interface AdmissionStatusSummary {
  has_form: boolean;
  is_complete: boolean;
  missing_count: number;
}

export interface PendingVerificationUser {
  id: number;
  student_code: string;
  name: string;
  email: string;
  is_verified: boolean;
  is_approved: boolean;
  date_joined: string | null;
  admission_status?: AdmissionStatusSummary;
}

export interface AdmissionFormData {
  submission_token: string;
  full_name: string;
  date_of_birth: string;
  gender: string;
  cnic_or_passport: string;
  mobile_whatsapp: string;
  email: string;
  occupation: string;
  current_address: string;
  course: string;
  preferred_shift: string;
  preferred_class_timing: string;
  admission_date: string;
  study_destination: string;
  purpose: string;
  target_band: string;
  parent_name: string;
  parent_relationship: string;
  parent_contact: string;
  parent_occupation: string;
  parent_address: string;
  last_qualification: string;
  school_college: string;
  currently_studying_working: string;
  ielts_pte_taken_before: boolean;
  previous_test_type: string;
  previous_score: string;
  declaration_accepted: boolean;
  student_signature: string;
  declaration_date: string;
  created_at: string;
}

export interface AdmissionFormPreviewResponse {
  has_form: boolean;
  is_complete: boolean;
  missing_fields: string[];
  form: AdmissionFormData | null;
}

export async function fetchPendingAdmissionForm(
  userId: number,
): Promise<AdmissionFormPreviewResponse> {
  const path = `/verification/${userId}/admission-form/`;
  return cachedGet(path, () => apiRequest<AdmissionFormPreviewResponse>(path));
}

export async function fetchPendingUsers(options?: {
  force?: boolean;
}): Promise<PendingVerificationUser[]> {
  return cachedGet(
    "/verification/",
    async () => {
      const data = await apiRequest<{ users: PendingVerificationUser[]; count: number }>(
        "/verification/",
      );
      return data.users;
    },
    options,
  );
}

export interface ApprovePendingPayload {
  name: string;
  start_date: string;
  course: "IELTS" | "PTE" | "Duolingo" | "Spoken English";
  shift: "Morning" | "Evening";
  fees: number;
}

export async function approvePendingUser(
  id: number,
  payload?: ApprovePendingPayload,
): Promise<PendingVerificationUser> {
  const data = await apiRequest<{ user: PendingVerificationUser }>(
    `/verification/${id}/approve/`,
    {
      method: "POST",
      body: payload ? JSON.stringify(payload) : undefined,
    },
  );
  invalidateAdminCache("/verification/");
  invalidateAdminCache("/all-students/");
  return data.user;
}

export async function deletePendingUser(id: number): Promise<void> {
  await apiRequest<void>(`/verification/${id}/`, {
    method: "DELETE",
  });
  invalidateAdminCache("/verification/");
}

export interface StudentStatusDetail {
  student: AdminStudent;
  account: {
    email: string;
    last_login: string | null;
    date_joined: string | null;
    is_verified: boolean;
    is_approved: boolean;
    plan_tier: string;
    ai_credits: number;
    target_band: number;
  } | null;
  performance: {
    total_attempts: number;
    completed_attempts: number;
    average_band: number | null;
    reading_submissions: number;
    writing_submissions: number;
    recent_attempts: Array<{
      id: number;
      module: string;
      title: string;
      status: string;
      band_score: number;
      created_at: string;
    }>;
  };
  attendance: {
    rolling_days: Array<{ date: string; present: boolean }>;
    present_count: number;
    absent_count: number;
    history: Array<{ date: string; is_present: boolean }>;
  };
  finance: {
    standard_fee: number;
    paid_amount: number;
    balance_due: number;
    fee_status: string;
    payments: Array<{
      id: number;
      amount: number;
      note: string;
      paid_at: string;
    }>;
  };
}

export function fetchStudentStatus(id: number): Promise<StudentStatusDetail> {
  return apiRequest<StudentStatusDetail>(`/all-students/${id}/status/`);
}

export interface AttendanceTimeSlot {
  start: string;
  end: string;
}

export interface AttendanceSettings {
  open_windows: AttendanceTimeSlot[];
  message_delay_minutes: number;
  updated_at?: string;
}

export function fetchAttendanceSettings(): Promise<AttendanceSettings> {
  return apiRequest<AttendanceSettings>("/attendance/settings/");
}

export function saveAttendanceSettings(
  payload: AttendanceSettings,
): Promise<AttendanceSettings> {
  return apiRequest<AttendanceSettings>("/attendance/settings/", {
    method: "PUT",
    body: JSON.stringify(payload),
  });
}

export interface RollingAttendanceEntry {
  date: string;
  present: boolean;
}

export interface RollingAttendanceUpdateResponse {
  student: AdminStudent;
  attendance: StudentStatusDetail["attendance"];
}

export function saveRollingAttendance(
  studentId: number,
  records: RollingAttendanceEntry[],
): Promise<RollingAttendanceUpdateResponse> {
  return apiRequest<RollingAttendanceUpdateResponse>("/attendance/rolling/", {
    method: "POST",
    body: JSON.stringify({ student_id: studentId, records }),
  });
}
