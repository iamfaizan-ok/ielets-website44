import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { AdminProvider, useAdmin } from "./context/AdminContext";

const AdminLayout = lazy(() =>
  import("./components/AdminLayout").then((m) => ({ default: m.AdminLayout })),
);
const AdminLoginPage = lazy(() =>
  import("./components/AdminLoginPage").then((m) => ({
    default: m.AdminLoginPage,
  })),
);
const DashboardPage = lazy(() =>
  import("./pages/DashboardPage").then((m) => ({ default: m.DashboardPage })),
);

const AlumniPage = lazy(() =>
  import("./pages/AlumniPage").then((m) => ({ default: m.AlumniPage })),
);
const AttendancePage = lazy(() =>
  import("./pages/AttendancePage").then((m) => ({ default: m.AttendancePage })),
);
const FinancePage = lazy(() =>
  import("./pages/FinancePage").then((m) => ({ default: m.FinancePage })),
);
const StudentVerificationPage = lazy(() =>
  import("./pages/StudentVerificationPage").then((m) => ({
    default: m.StudentVerificationPage,
  })),
);
const StudentsPage = lazy(() =>
  import("./pages/StudentsPage").then((m) => ({ default: m.StudentsPage })),
);

function AdminShell() {
  const { user, authChecked } = useAdmin();

  if (!authChecked) {
    return (
      <div className="min-h-screen bg-[#eaecef] p-6">
        <div className="mx-auto max-w-[1440px] space-y-4 animate-pulse">
          <div className="h-14 rounded-2xl bg-white/80" />
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="h-28 rounded-2xl bg-white/80" />
            <div className="h-28 rounded-2xl bg-white/80" />
            <div className="h-28 rounded-2xl bg-white/80" />
            <div className="h-28 rounded-2xl bg-white/80" />
          </div>
          <div className="h-64 rounded-2xl bg-white/80" />
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <Suspense
        fallback={
          <div className="flex min-h-screen items-center justify-center bg-[#eaecef] text-sm font-semibold text-slate-600">
            Loading sign in...
          </div>
        }
      >
        <AdminLoginPage />
      </Suspense>
    );
  }

  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[#eaecef] text-sm font-semibold text-slate-600">
          Loading admin portal...
        </div>
      }
    >
      <AdminLayout>
        <Suspense
          fallback={
            <div className="py-8 text-center text-sm font-medium text-slate-500">
              Loading workspace...
            </div>
          }
        >
          <Routes>
            <Route path="/" element={<DashboardPage />} />
            <Route path="/verification" element={<StudentVerificationPage />} />
            <Route path="/students" element={<StudentsPage />} />
            <Route path="/attendance" element={<AttendancePage />} />
            <Route path="/finance" element={<FinancePage />} />
            <Route path="/alumni" element={<AlumniPage />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </Suspense>
      </AdminLayout>
    </Suspense>
  );
}

export function App() {
  return (
    <AdminProvider>
      <AdminShell />
    </AdminProvider>
  );
}

export default App;
