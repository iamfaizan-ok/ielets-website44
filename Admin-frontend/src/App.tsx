import { Navigate, Route, Routes } from "react-router-dom";
import { AdminLayout } from "./components/AdminLayout";
import { AdminLoginPage } from "./components/AdminLoginPage";
import { GlobalButtonCooldown } from "./components/GlobalButtonCooldown";
import { AdminProvider, useAdmin } from "./context/AdminContext";
import { AlumniPage } from "./pages/AlumniPage";
import { AttendancePage } from "./pages/AttendancePage";
import { DashboardPage } from "./pages/DashboardPage";
import { FinancePage } from "./pages/FinancePage";
import { StudentVerificationPage } from "./pages/StudentVerificationPage";
import { StudentsPage } from "./pages/StudentsPage";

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
      <Routes>
        <Route path="/" element={<DashboardPage />} />
        <Route path="/verification" element={<StudentVerificationPage />} />
        <Route path="/students" element={<StudentsPage />} />
        <Route path="/attendance" element={<AttendancePage />} />
        <Route path="/finance" element={<FinancePage />} />
        <Route path="/alumni" element={<AlumniPage />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </AdminLayout>
  );
}

export function App() {
  return (
    <AdminProvider>
      <GlobalButtonCooldown />
      <AdminShell />
    </AdminProvider>
  );
}

export default App;
