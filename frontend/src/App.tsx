import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "@/store/auth";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { RequireStaff } from "@/components/auth/RequireStaff";
import { AppLayout } from "@/components/layout/AppLayout";
import { MembrePage } from "@/pages/MembrePage";
import { DashboardPage } from "@/pages/DashboardPage";
import { FidelesPage } from "@/pages/FidelesPage";
import { FideleDetailPage } from "@/pages/FideleDetailPage";
import { FideleFormPage } from "@/pages/FideleFormPage";
import { DepartementsPage } from "@/pages/DepartementsPage";
import { DepartementDetailPage } from "@/pages/DepartementDetailPage";
import { CultesPage } from "@/pages/CultesPage";
import { CulteDetailPage } from "@/pages/CulteDetailPage";
import { PresencesPage } from "@/pages/PresencesPage";
import { FinancesPage } from "@/pages/FinancesPage";
import { ActivitesPage } from "@/pages/ActivitesPage";
import { AnnoncesPage } from "@/pages/AnnoncesPage";
import { RapportsPage } from "@/pages/RapportsPage";
import { ParametresPage } from "@/pages/ParametresPage";
import { StaffLoginPage } from "@/pages/StaffLoginPage";
import { SuperAdminLoginPage } from "@/pages/SuperAdminLoginPage";
import { PasteurLoginPage } from "@/pages/PasteurLoginPage";
import { TresorierLoginPage } from "@/pages/TresorierLoginPage";
import { SecretaireLoginPage } from "@/secretaire/login";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/staff/login" element={<StaffLoginPage />} />
          <Route path="/super-admin/login" element={<SuperAdminLoginPage />} />
          <Route path="/pasteur/login" element={<PasteurLoginPage />} />
          <Route path="/admin/login" element={<Navigate to="/super-admin/login" replace />} />
          <Route path="/secretaire/login" element={<SecretaireLoginPage />} />
          <Route path="/tresorier/login" element={<TresorierLoginPage />} />
          <Route path="/inscription" element={<FideleFormPage />} />
          <Route element={<RequireAuth />}>
            <Route path="/membre" element={<MembrePage />} />
          </Route>
          <Route element={<RequireStaff />}>
            <Route element={<AppLayout />}>
              <Route path="/" element={<Navigate to="/dashboard" replace />} />
              <Route path="dashboard" element={<DashboardPage />} />
              <Route path="fideles" element={<FidelesPage />} />
              <Route path="fideles/nouveau" element={<FideleFormPage />} />
              <Route path="fideles/:id/edit" element={<FideleFormPage />} />
              <Route path="fideles/:id" element={<FideleDetailPage />} />
              <Route path="departements" element={<DepartementsPage />} />
              <Route path="departements/:id" element={<DepartementDetailPage />} />
              <Route path="cultes" element={<CultesPage />} />
              <Route path="cultes/:id" element={<CulteDetailPage />} />
              <Route path="presences" element={<PresencesPage />} />
              <Route path="finances" element={<FinancesPage />} />
              <Route path="activites" element={<ActivitesPage />} />
              <Route path="annonces" element={<AnnoncesPage />} />
              <Route path="rapports" element={<RapportsPage />} />
              <Route path="parametres" element={<ParametresPage />} />
            </Route>
          </Route>
          <Route path="*" element={<Navigate to="/dashboard" replace />} />
        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
}
