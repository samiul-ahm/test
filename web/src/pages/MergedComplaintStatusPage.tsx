import { ArrowLeft, Check, GitMerge, RefreshCw, ShieldCheck } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { useMergedComplaintSummary } from "../hooks/complaints";
import { StatusBadge } from "../components/shared/StatusBadge";
import { Button } from "../components/ui/button";

export function MergedComplaintStatusPage() {
  const { trackingId = "" } = useParams();
  const query = useMergedComplaintSummary(trackingId);
  if (query.isLoading) return <main className="page-shell"><div className="complaint-loading" aria-live="polite">Loading survivor status…</div></main>;
  if (query.isError || !query.data) return <main className="page-shell"><section className="panel complaint-error" role="alert"><strong>Survivor status is unavailable</strong><p>{query.error?.message ?? "This complaint could not be found."}</p><Link to="/complaints" className="back-link"><ArrowLeft size={15} /> Back to complaints</Link></section></main>;

  return <main className="page-shell merged-status-page">
    <Link to="/complaints" className="back-link"><ArrowLeft size={15} /> Back to complaints</Link>
    <section className="panel merged-status-card">
      <span className="merged-status-icon"><GitMerge size={20} /></span>
      <span className="eyebrow"><i className="eyebrow-dot" />SURVIVING COMPLAINT</span>
      <h1>{query.data.trackingId}</h1>
      <p>This is the current status of the complaint that continues after the duplicate merge.</p>
      <div className="merged-status-facts"><div><small>Current status</small><strong><StatusBadge status={query.data.status} /></strong></div><div><small>Current Owner</small><strong><ShieldCheck size={15} />{query.data.ownerRole}</strong></div></div>
      <section className="merged-status-tasks" aria-labelledby="merged-status-tasks-heading">
        <h2 id="merged-status-tasks-heading">Task statuses</h2>
        {query.data.tasks.length ? <ul className="merged-status-task-list">{query.data.tasks.map((task, index) => <li className="merged-status-task-row" key={`${task.component}-${index}`}><strong>{task.component}</strong><span className="task-state">{task.status}</span></li>)}</ul> : <p className="merged-status-task-empty">No tasks are assigned to this complaint yet.</p>}
      </section>
      <section className="merged-status-resolution" aria-labelledby="merged-status-resolution-heading">
        <div className="panel-heading"><div><h2 id="merged-status-resolution-heading">Resolution message</h2><p>Written update from the surviving complaint</p></div></div>
        {query.data.resolutionText ? <div className="resolution-box"><span className="resolution-icon"><Check size={16} /></span><div><strong>{query.data.resolutionText}</strong></div></div> : <p className="muted-copy">A written resolution will appear here when the case is ready.</p>}
      </section>
      <Button variant="secondary" onClick={() => void query.refetch()} disabled={query.isFetching}><RefreshCw size={14} />{query.isFetching ? "Refreshing…" : "Refresh status"}</Button>
      <p className="merged-status-privacy">This view shows the complaint status, Owner role, task status by component, and resolution message when available. Assignees, due dates, remarks, rejection reason, description, attachments, timeline, and complainer identity aren’t shown here.</p>
    </section>
  </main>;
}
