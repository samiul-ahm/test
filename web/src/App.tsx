import { useEffect, useState } from "react";
import { QueryClient, QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { BrowserRouter, Navigate, Route, Routes, useLocation, useNavigate } from "react-router-dom";
import { MOCK_USER_ROLE, type AuthUser } from "@cmp3/shared";
import { getCurrentUser, getCsrfToken, logout } from "./api/auth";
import { AppFrame } from "./components/layout/AppFrame";
import { ToastProvider } from "./components/shared/ToastProvider";
import { LandingPage } from "./pages/LandingPage";
import { LoginPage } from "./pages/LoginPage";
import { ProtectedPage } from "./pages/ProtectedPage";

function ProtectedLayout({ user, onUserChange }: { user: AuthUser | null; onUserChange: (user: AuthUser | null) => void }) {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  if (!user) {
    const from = `${location.pathname}${location.search}${location.hash}`;
    return <Navigate to="/login" state={{ from }} replace />;
  }

  async function handleLogout() {
    const csrfToken = await getCsrfToken();
    await logout(csrfToken);
    queryClient.clear();
    onUserChange(null);
    navigate("/", { replace: true });
  }

  return <AppFrame role={user.viewRole} userName={user.name} onLogout={handleLogout} />;
}

function ApplicationRoutes({ user, onUserChange }: { user: AuthUser | null; onUserChange: (user: AuthUser | null) => void }) {
  return <Routes>
    <Route path="/" element={<LandingPage />} />
    <Route path="/login" element={user ? <Navigate to="/dashboard" replace /> : <LoginPage onLogin={onUserChange} />} />
    <Route element={<ProtectedLayout user={user} onUserChange={onUserChange} />}>
      <Route path="/dashboard" element={<ProtectedPage role={user?.viewRole ?? MOCK_USER_ROLE.STUDENT} />} />
      <Route path="/complaints" element={<ProtectedPage role={user?.viewRole ?? MOCK_USER_ROLE.STUDENT} />} />
      <Route path="/complaints/:id" element={<ProtectedPage role={user?.viewRole ?? MOCK_USER_ROLE.STUDENT} />} />
      <Route path="/complaints/:trackingId/merge-status" element={<ProtectedPage role={user?.viewRole ?? MOCK_USER_ROLE.STUDENT} />} />
      <Route path="/submit" element={<ProtectedPage role={user?.viewRole ?? MOCK_USER_ROLE.STUDENT} />} />
      <Route path="/ccm/queue" element={<ProtectedPage role={user?.viewRole ?? MOCK_USER_ROLE.STUDENT} />} />
      <Route path="/public" element={<ProtectedPage role={user?.viewRole ?? MOCK_USER_ROLE.STUDENT} />} />
      <Route path="/analytics" element={<ProtectedPage role={user?.viewRole ?? MOCK_USER_ROLE.STUDENT} />} />
      <Route path="/admin/components" element={<ProtectedPage role={user?.viewRole ?? MOCK_USER_ROLE.STUDENT} />} />
      <Route path="/admin/users" element={<ProtectedPage role={user?.viewRole ?? MOCK_USER_ROLE.STUDENT} />} />
      <Route path="/notifications" element={<ProtectedPage role={user?.viewRole ?? MOCK_USER_ROLE.STUDENT} />} />
    </Route>
    <Route path="*" element={<Navigate to="/" replace />} />
  </Routes>;
}

export default function App() {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [queryClient] = useState(() => new QueryClient({ defaultOptions: { queries: { retry: false } } }));

  function updateUser(nextUser: AuthUser | null) {
    queryClient.clear();
    setUser(nextUser);
  }

  useEffect(() => {
    let active = true;
    getCurrentUser()
      .then((currentUser) => { if (active) setUser(currentUser); })
      .catch(() => { if (active) setUser(null); })
      .finally(() => { if (active) setIsLoading(false); });
    return () => { active = false; };
  }, []);

  return <QueryClientProvider client={queryClient}><BrowserRouter><ToastProvider>{isLoading ? <main className="auth-loading" aria-live="polite">Checking your account…</main> : <ApplicationRoutes user={user} onUserChange={updateUser} />}</ToastProvider></BrowserRouter></QueryClientProvider>;
}
