import { lazy, Suspense } from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { AdminLayout } from "./components/AdminLayout";
import { AdminLoginPage } from "./components/AdminLoginPage";
import { AdminProvider, useAdmin } from "./context/AdminContext";
import { DashboardPage } from "./pages/DashboardPage";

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
      <div className="flex min-h-screen items-center justify-center bg-[#eaecef] text-sm font-semibold text-slate-600">
        Verifying admin session...
      </div>
    );
  }

  if (!user) {
    return <AdminLoginPage />;
  }

  return (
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
