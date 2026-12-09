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
import { MoissonPage } from "@/pages/MoissonPage";
import { LoginPage } from "@/pages/LoginPage";
import { LOGIN_PATH } from "@/lib/authRedirect";
import { INSCRIPTION_PATH } from "@/lib/appConfig";

export default function App() {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>
          <Route path={LOGIN_PATH} element={<LoginPage />} />
          <Route path="/staff/login" element={<Navigate to={LOGIN_PATH} replace />} />
          <Route path="/super-admin/login" element={<Navigate to={LOGIN_PATH} replace />} />
          <Route path="/pasteur/login" element={<Navigate to={LOGIN_PATH} replace />} />
          <Route path="/admin/login" element={<Navigate to={LOGIN_PATH} replace />} />
          <Route path="/secretaire/login" element={<Navigate to={LOGIN_PATH} replace />} />
          <Route path="/tresorier/login" element={<Navigate to={LOGIN_PATH} replace />} />
          <Route path={INSCRIPTION_PATH} element={<FideleFormPage />} />
          {/* Ancien lien court → URL unique du QR */}
          <Route path="/inscription" element={<Navigate to={INSCRIPTION_PATH} replace />} />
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
              <Route path="moisson" element={<MoissonPage />} />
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
