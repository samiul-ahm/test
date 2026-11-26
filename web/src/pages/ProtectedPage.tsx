import { Bell, BookOpen, ChartNoAxesColumn, FilePlus2, FolderKanban, LockKeyhole, Settings, Users } from "lucide-react";
import { Navigate, useLocation } from "react-router-dom";
import { MOCK_USER_ROLE, type MockUserRole } from "@cmp3/shared";
import { ComplaintDetailPreview } from "../components/complaints/ComplaintDetailPreview";
import { ComplaintPreview } from "../components/complaints/ComplaintPreview";
import { DashboardPreview } from "../components/dashboard/DashboardPreview";
import { SubmitComplaintPage } from "./SubmitComplaintPage";
import { CcmQueuePage } from "./CcmQueuePage";
import { MergedComplaintStatusPage } from "./MergedComplaintStatusPage";

const titles: Record<string, { title: string; description: string; icon: typeof LockKeyhole }> = {
  "/submit": { title: "Submit a complaint", description: "Tell us what happened. Your report will be handled with care.", icon: FilePlus2 },
  "/ccm/queue": { title: "CCM triage queue", description: "Review and route cases that need help finding the right team.", icon: FolderKanban },
  "/public": { title: "Public dashboard", description: "A transparent view of complaints shared with the community.", icon: ChartNoAxesColumn },
  "/analytics": { title: "Analytics", description: "Understand resolution times, workload and recurring themes.", icon: ChartNoAxesColumn },
  "/admin/components": { title: "Manage components", description: "Manage organizational layers, components, members and delegation.", icon: Settings },
  "/admin/users": { title: "Manage users", description: "Manage accounts, role assignments and affiliations.", icon: Users },
  "/notifications": { title: "Notifications", description: "Stay up to date on changes to your cases.", icon: Bell },
};
const access: Record<string, MockUserRole[]> = {
  "/dashboard": [MOCK_USER_ROLE.STUDENT, MOCK_USER_ROLE.ASSIGNED_RESOLVER, MOCK_USER_ROLE.OWNER, MOCK_USER_ROLE.CCM, MOCK_USER_ROLE.ADMIN],
  "/complaints": [MOCK_USER_ROLE.STUDENT, MOCK_USER_ROLE.ASSIGNED_RESOLVER, MOCK_USER_ROLE.OWNER, MOCK_USER_ROLE.CCM, MOCK_USER_ROLE.ADMIN],
  "/submit": [MOCK_USER_ROLE.STUDENT],
  "/ccm/queue": [MOCK_USER_ROLE.CCM],
  "/public": [MOCK_USER_ROLE.STUDENT, MOCK_USER_ROLE.ASSIGNED_RESOLVER, MOCK_USER_ROLE.OWNER, MOCK_USER_ROLE.CCM, MOCK_USER_ROLE.ADMIN],
  "/analytics": [MOCK_USER_ROLE.ASSIGNED_RESOLVER, MOCK_USER_ROLE.OWNER, MOCK_USER_ROLE.CCM, MOCK_USER_ROLE.ADMIN],
  "/admin/components": [MOCK_USER_ROLE.ADMIN],
  "/admin/users": [MOCK_USER_ROLE.ADMIN],
  "/notifications": [MOCK_USER_ROLE.STUDENT, MOCK_USER_ROLE.ASSIGNED_RESOLVER, MOCK_USER_ROLE.OWNER, MOCK_USER_ROLE.CCM, MOCK_USER_ROLE.ADMIN],
};

export function ProtectedPage({ role }: { role: MockUserRole }) {
  const { pathname } = useLocation();
  const route = pathname.startsWith("/complaints/") ? "/complaints" : pathname;
  if (!access[route]?.includes(role)) return <Navigate to="/dashboard" replace />;
  if (/^\/complaints\/[^/]+\/merge-status$/.test(pathname)) return <MergedComplaintStatusPage />;
  if (pathname === "/dashboard") return <DashboardPreview role={role} />;
  if (pathname === "/complaints") return <ComplaintPreview role={role} />;
  if (pathname.startsWith("/complaints/")) return <ComplaintDetailPreview />;
  if (pathname === "/submit") return <SubmitComplaintPage />;
  if (pathname === "/ccm/queue") return <CcmQueuePage />;
  const page = titles[pathname];
  if (!page) return <Navigate to="/dashboard" replace />;
  const Icon = page.icon;
  return <main className="page-shell"><div className="page-heading"><div><span className="eyebrow"><i className="eyebrow-dot" />WORKSPACE</span><h1>{page.title}</h1><p>{page.description}</p></div></div><section className="placeholder-card"><span className="placeholder-icon"><Icon size={22} /></span><h2>{page.title} is coming into focus</h2><p>This screen is part of the CampusCare workspace. Its workflow will be added in a later feature.</p><div className="placeholder-meta"><i className="status-dot" />Feature 01 placeholder <span className="meta-divider">·</span><BookOpen size={12} />Mock preview</div></section></main>;
}
