import { useState, type FormEvent } from "react";
import { ArrowLeft, ArrowRight, CalendarDays, Check, Clock3, Download, FileText, GitMerge, LockKeyhole, MessageSquare, Paperclip, ShieldCheck, UserRound } from "lucide-react";
import { Link, useParams } from "react-router-dom";
import { COMPLAINT_STATUS, PRIORITIES, type ComplaintStatus, type Priority } from "@cmp3/shared";
import { useAddComplaintRemark, useAttachmentDownload, useComplaintDetail, useComplaintIdentity, useComplaintTransition } from "../../hooks/complaints";
import { StatusBadge } from "../shared/StatusBadge";
import { ComplaintOwnershipPreview } from "./ComplaintOwnershipPreview";
import { Button } from "../ui/button";

function formatDate(value: string | null): string {
  return value ? new Date(value).toLocaleString() : "Not set";
}

function readableEvent(value: string): string {
  return value.replaceAll("_", " ").replace(/^./, (character) => character.toUpperCase());
}

function assigneeLabel(task: { assigneeRole: string | null; assigneeName: string | null; assigneeTitle: string | null; assigneeMemberRole: string | null }): string {
  if (!task.assigneeName) return task.assigneeRole ? `Assigned to ${task.assigneeRole}` : "No resolver assigned";
  const details = [task.assigneeRole, task.assigneeTitle, task.assigneeMemberRole?.replaceAll("_", " ")].filter(Boolean);
  return `Assigned to ${task.assigneeName}${details.length ? ` · ${details.join(" · ")}` : ""}`;
}

function remarkAuthorLabel(remark: { authorName: string | null; authorRole: string; authorTitle: string | null; authorMemberRole: string | null }, fallback: string): string {
  if (!remark.authorName) return fallback;
  const details = [remark.authorRole, remark.authorTitle, remark.authorMemberRole?.replaceAll("_", " ")].filter(Boolean);
  return `${remark.authorName}${details.length ? ` · ${details.join(" · ")}` : ""}`;
}

function ownerDisplay(complaint: { ownerName: string | null; ownerRole: string; ownerMemberRole: string | null }): string {
  if (!complaint.ownerName) return complaint.ownerRole;
  const details = [complaint.ownerRole, complaint.ownerMemberRole?.replaceAll("_", " ")].filter(Boolean);
  return `${complaint.ownerName}${details.length ? ` · ${details.join(" · ")}` : ""}`;
}

function transitionLabel(from: ComplaintStatus, to: ComplaintStatus): string {
  if (to === COMPLAINT_STATUS.TRIAGED) return "Triage case";
  if (to === COMPLAINT_STATUS.ASSIGNED) return "Assign resolver";
  if (to === COMPLAINT_STATUS.IN_PROGRESS) return from === COMPLAINT_STATUS.RESOLUTION_PROPOSED ? "Request rework" : "Start work";
  if (to === COMPLAINT_STATUS.NEEDS_INFO) return "Request information";
  if (to === COMPLAINT_STATUS.RESOLUTION_PROPOSED) return "Propose resolution";
  if (to === COMPLAINT_STATUS.CLOSED) return from === COMPLAINT_STATUS.SUBMITTED ? "Reject complaint" : "Review proposal and close";
  return `Move to ${to}`;
}

export function ComplaintDetailPreview() {
  const { id = "" } = useParams();
  const detailQuery = useComplaintDetail(id);
  const complaint = detailQuery.data;
  const identityQuery = useComplaintIdentity(id, complaint?.canRequestIdentity === true);
  const attachmentDownload = useAttachmentDownload();
  const transition = useComplaintTransition(id);
  const addRemark = useAddComplaintRemark(id);
  const [downloadError, setDownloadError] = useState("");
  const [selectedTarget, setSelectedTarget] = useState<ComplaintStatus | "">("");
  const [selectedTaskId, setSelectedTaskId] = useState("");
  const [priority, setPriority] = useState<Priority>("Medium");
  const [outcome, setOutcome] = useState<"Resolved" | "Rejected">("Resolved");
  const [resolutionText, setResolutionText] = useState("");
  const [actionNote, setActionNote] = useState("");
  const [remarkBody, setRemarkBody] = useState("");
  const [remarkTaskId, setRemarkTaskId] = useState<string | undefined>();
  const [remarkError, setRemarkError] = useState("");

  if (detailQuery.isLoading) return <main className="page-shell"><div className="complaint-loading" aria-live="polite">Loading complaint…</div></main>;
  if (detailQuery.error || !complaint) return <main className="page-shell"><Link to="/complaints" className="back-link"><ArrowLeft size={15} /> Back to complaints</Link><section className="panel complaint-error" role="alert"><span className="detail-icon"><LockKeyhole size={18} /></span><strong>{detailQuery.error?.message ?? "The complaint is unavailable."}</strong><p>Only authorized case participants can read complaint details.</p></section></main>;
  const complaintRecord = complaint;

  function submitTransition(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedTarget) return;
    const payload: { priority?: Priority; outcome?: "Resolved" | "Rejected"; resolutionText?: string; reason?: string; message?: string; taskId?: string } = {};
    if (requiresTask && selectedTaskId) payload.taskId = selectedTaskId;
    if (selectedTarget === COMPLAINT_STATUS.TRIAGED || complaintRecord.status === COMPLAINT_STATUS.REOPENED || complaintRecord.status === COMPLAINT_STATUS.APPEALED) payload.priority = priority;
    if (selectedTarget === COMPLAINT_STATUS.CLOSED && complaintRecord.status !== COMPLAINT_STATUS.SUBMITTED) payload.outcome = outcome;
    if (selectedTarget === COMPLAINT_STATUS.RESOLUTION_PROPOSED || selectedTarget === COMPLAINT_STATUS.CLOSED && outcome === "Resolved") payload.resolutionText = resolutionText;
    if (selectedTarget === COMPLAINT_STATUS.NEEDS_INFO || complaintRecord.status === COMPLAINT_STATUS.NEEDS_INFO) payload.message = actionNote;
    if (selectedTarget === COMPLAINT_STATUS.CLOSED && (complaintRecord.status === COMPLAINT_STATUS.SUBMITTED || outcome === "Rejected")) payload.reason = actionNote;
    if (selectedTarget === COMPLAINT_STATUS.IN_PROGRESS && complaintRecord.status === COMPLAINT_STATUS.RESOLUTION_PROPOSED) payload.reason = actionNote;
    transition.mutate({ to: selectedTarget, payload }, { onSuccess: () => { setSelectedTarget(""); setSelectedTaskId(""); setActionNote(""); setResolutionText(""); } });
  }

  function submitRemark(event: FormEvent<HTMLFormElement>, taskId?: string) {
    event.preventDefault();
    setRemarkError("");
    addRemark.mutate({ body: remarkBody, ...(taskId ? { taskId } : {}) }, {
      onSuccess: () => { setRemarkBody(""); setRemarkTaskId(undefined); },
      onError: (error) => setRemarkError(error.message),
    });
  }

  const selectedAction = selectedTarget;
  const startsTask = selectedTarget === COMPLAINT_STATUS.IN_PROGRESS &&
    (complaint.status === COMPLAINT_STATUS.ASSIGNED || complaint.status === COMPLAINT_STATUS.IN_PROGRESS);
  const proposesTask = selectedTarget === COMPLAINT_STATUS.RESOLUTION_PROPOSED;
  const taskTransition = startsTask || proposesTask;
  const eligibleTasks = complaint.tasks.filter((task) => task.canWrite && (
    startsTask ? task.status === COMPLAINT_STATUS.ASSIGNED
      : proposesTask ? task.status === COMPLAINT_STATUS.IN_PROGRESS
        : false
  ));
  const requiresTask = taskTransition && complaint.tasks.some((task) => task.canWrite);
  const showResolution = selectedAction === COMPLAINT_STATUS.RESOLUTION_PROPOSED || selectedAction === COMPLAINT_STATUS.CLOSED && outcome === "Resolved";
  const showMessage = selectedAction === COMPLAINT_STATUS.NEEDS_INFO || complaint.status === COMPLAINT_STATUS.NEEDS_INFO;
  const showReason = selectedAction === COMPLAINT_STATUS.CLOSED && (complaint.status === COMPLAINT_STATUS.SUBMITTED || outcome === "Rejected") || selectedAction === COMPLAINT_STATUS.IN_PROGRESS && complaint.status === COMPLAINT_STATUS.RESOLUTION_PROPOSED;

  return <main className="page-shell case-detail-page">
    <Link to="/complaints" className="back-link"><ArrowLeft size={15} /> Back to complaints</Link>
    <div className="page-heading detail-heading"><div><span className="eyebrow"><i className="eyebrow-dot" />CASE {complaint.trackingId}</span><h1>{complaint.title}</h1><p>{complaint.category} · {complaint.component} · Submitted {formatDate(complaint.createdAt)}</p></div><StatusBadge status={complaint.status} /></div>
    {complaint.mergedInto && <aside className="merged-into-callout"><span className="merged-into-icon"><GitMerge size={17} /></span><div><strong>This complaint was merged</strong><p>Continue tracking the surviving case <Link to={`/complaints/${encodeURIComponent(complaint.mergedInto.trackingId)}/merge-status`}>{complaint.mergedInto.trackingId}</Link>.</p><div className="merged-into-meta"><span>Current status</span><StatusBadge status={complaint.mergedInto.status} /><span>Current Owner: {complaint.mergedInto.ownerRole}</span></div></div></aside>}
    <div className="detail-layout"><div className="detail-main-column">
      <section className="panel detail-summary"><div className="detail-section-heading"><div><span className="detail-icon"><FileText size={16} /></span><div><h2>Case overview</h2><p>Current status and responsibility</p></div></div>{complaint.priority && <span className={`priority-label priority-${complaint.priority.toLowerCase()}`}>{complaint.priority} priority</span>}</div><div className="detail-facts"><div><small>{complaint.status === COMPLAINT_STATUS.MERGED ? "Owner before merge" : "Overall owner"}</small><strong><ShieldCheck size={14} /> {ownerDisplay(complaint)}</strong></div><div><small>Due date</small><strong className={complaint.overdue ? "is-overdue" : ""}><CalendarDays size={14} /> {formatDate(complaint.dueDate)}{complaint.overdue && " · Overdue"}</strong></div><div><small>Category</small><strong>{complaint.category}</strong></div><div><small>Case status</small><strong><StatusBadge status={complaint.status} /></strong></div></div>{complaint.status === "Closed" && <div className="outcome-callout"><Check size={16} /><span><b>Outcome: {complaint.outcome ?? "Not recorded"}</b><small>{complaint.resolutionReason ?? "The case has been closed."}</small></span></div>}</section>
      <section className="panel"><div className="panel-heading"><div><h2>Complaint details</h2><p>What the student reported</p></div></div><p className="case-description">{complaint.description}</p></section>
      <section className="panel"><div className="panel-heading"><div><h2>Timeline</h2><p>Updates are shown by role, without personal names</p></div><Clock3 size={16} /></div>{complaint.timeline.length ? <ol className="case-timeline">{complaint.timeline.map((event, index) => <li key={event.id}><span className={`timeline-marker ${index === complaint.timeline.length - 1 ? "timeline-marker-active" : ""}`} /><div><div className="timeline-event-top"><strong>{readableEvent(event.type)}</strong><small>{formatDate(event.createdAt)}</small></div><span className="timeline-role">{event.actorRole}</span>{(event.toValue || event.note) && <p>{event.note ?? event.toValue}</p>}</div></li>)}</ol> : <p className="muted-copy">No timeline events are available.</p>}</section>
      <section className="panel">
        <div className="panel-heading"><div><h2>Tasks and remarks</h2><p>Work assigned to the resolution team</p></div><MessageSquare size={16} /></div>
        {complaint.tasks.length ? complaint.tasks.map((task) => <article className="task-card" key={task.id}>
          <div className="task-card-top"><span className="task-status-dot" /><strong>{task.component}</strong><span className="task-state">{task.status}</span></div>
          <p>{assigneeLabel(task)}{task.dueDate ? ` · Due ${formatDate(task.dueDate)}` : ""}</p>
          {task.remarks.map((remark) => <div className="remark-row" key={remark.id}><span className="avatar-mark small-avatar">{remark.authorName?.slice(0, 1).toUpperCase() ?? "R"}</span><div><b>{remarkAuthorLabel(remark, "Resolver update")}</b><p>{remark.body}</p><small>{formatDate(remark.createdAt)}</small></div></div>)}
          {task.canWrite && task.status === COMPLAINT_STATUS.IN_PROGRESS && <form className="workflow-remark-form" onSubmit={(event) => submitRemark(event, task.id)}><label className="workflow-field-label" htmlFor={`task-remark-${task.id}`}>Add a task update</label><textarea id={`task-remark-${task.id}`} value={remarkTaskId === task.id ? remarkBody : ""} onChange={(event) => { setRemarkTaskId(task.id); setRemarkBody(event.target.value); }} placeholder="Share a concise investigation update." required maxLength={10_000} /><Button type="submit" variant="secondary" disabled={addRemark.isPending}>{addRemark.isPending ? "Saving…" : "Add update"}</Button></form>}
        </article>) : <p className="muted-copy">No tasks have been created for this case.</p>}
        {complaint.remarks.map((remark) => <div className="remark-row" key={remark.id}><span className="avatar-mark small-avatar">{remark.authorName?.slice(0, 1).toUpperCase() ?? "O"}</span><div><b>{remarkAuthorLabel(remark, "Case update")}</b><p>{remark.body}</p><small>{formatDate(remark.createdAt)}</small></div></div>)}
        {complaint.canAddCaseRemark && <form className="workflow-remark-form" onSubmit={(event) => submitRemark(event)}><label className="workflow-field-label" htmlFor="case-remark">Add a case update</label><textarea id="case-remark" value={remarkBody} onChange={(event) => setRemarkBody(event.target.value)} placeholder="Share a concise update with the case participants." required maxLength={10_000} /><Button type="submit" variant="secondary" disabled={addRemark.isPending}>{addRemark.isPending ? "Saving…" : "Add update"}</Button></form>}
        {remarkError && <p className="workflow-form-error" role="alert">{remarkError}</p>}
      </section>
      <ComplaintOwnershipPreview trackingId={complaint.trackingId} complaint={complaint} />
      <section className="panel"><div className="panel-heading"><div><h2>Resolution</h2><p>Written decision and next steps</p></div></div>{complaint.resolutionText ? <div className="resolution-box"><span className="resolution-icon"><Check size={16} /></span><div><strong>{complaint.resolutionText}</strong>{complaint.resolutionReason && <p>{complaint.resolutionReason}</p>}</div></div> : <p className="muted-copy">A written resolution will appear here when the case is ready.</p>}</section>
      <section className="panel"><div className="panel-heading"><div><h2>Attachments</h2><p>Files shared with this complaint</p></div><Paperclip size={16} /></div>{complaint.attachments.length ? complaint.attachments.map((attachment) => <div className="attachment-row" key={attachment.id}><span className="attachment-icon"><FileText size={16} /></span><div><strong>{attachment.fileName}</strong><small>{attachment.mimeType} · {Math.ceil(attachment.sizeBytes / 1024)} KB</small></div><Button variant="ghost" aria-label={`Download ${attachment.fileName}`} disabled={attachmentDownload.isPending} onClick={() => { setDownloadError(""); attachmentDownload.mutate({ trackingId: complaint.trackingId, attachmentId: attachment.id }, { onSuccess: ({ url }) => window.location.assign(url), onError: (error) => setDownloadError(error.message) }); }}><Download size={15} /></Button></div>) : <p className="muted-copy">No files were attached to this complaint.</p>}{downloadError && <p className="complaint-error-copy" role="alert">{downloadError}</p>}</section>
    </div><aside className="detail-aside"><section className="panel action-panel"><div className="panel-heading"><div><h2>Available actions</h2><p>{complaint.availableTransitions.length ? "Choose an action allowed for this case." : "No workflow actions are available to your account right now."}</p></div></div>{complaint.availableTransitions.length > 0 && <div className="detail-actions">{complaint.availableTransitions.map((target) => <button type="button" key={target} className={`workflow-action-option ${selectedTarget === target ? "is-selected" : ""}`} onClick={() => { setSelectedTarget(target); setActionNote(""); setResolutionText(""); }}><span><b>{transitionLabel(complaint.status, target)}</b><small>{target === COMPLAINT_STATUS.IN_PROGRESS && complaint.status === COMPLAINT_STATUS.IN_PROGRESS ? "Start your assigned task · case remains In progress" : `${complaint.status} → ${target}`}</small></span><ArrowRight size={15} /></button>)}</div>}{selectedTarget && <form className="workflow-transition-form" onSubmit={submitTransition}>
        {(selectedTarget === COMPLAINT_STATUS.TRIAGED || complaint.status === COMPLAINT_STATUS.REOPENED || complaint.status === COMPLAINT_STATUS.APPEALED) && <div className="field-block"><label htmlFor="transition-priority">Priority</label><select id="transition-priority" value={priority} onChange={(event) => setPriority(event.target.value as Priority)}>{PRIORITIES.map((item) => <option key={item} value={item}>{item}</option>)}</select>{selectedTarget === COMPLAINT_STATUS.TRIAGED && <span className="field-help">This priority sets the case due date.</span>}</div>}
        {selectedTarget === COMPLAINT_STATUS.CLOSED && complaint.status !== COMPLAINT_STATUS.SUBMITTED && <div className="field-block"><label htmlFor="transition-outcome">Decision</label><select id="transition-outcome" value={outcome} onChange={(event) => setOutcome(event.target.value as "Resolved" | "Rejected")}><option value="Resolved">Resolved</option><option value="Rejected">Rejected</option></select></div>}
        {requiresTask && <div className="field-block"><label htmlFor="transition-task">Task</label><select id="transition-task" value={selectedTaskId} onChange={(event) => setSelectedTaskId(event.target.value)} required><option value="">Choose a task</option>{eligibleTasks.map((task) => <option key={task.id} value={task.id}>{task.component} · {task.status}</option>)}</select></div>}
        {showResolution && <div className="field-block"><label htmlFor="transition-resolution">{selectedTarget === COMPLAINT_STATUS.RESOLUTION_PROPOSED ? "Proposed resolution" : "Resolution"}</label><textarea id="transition-resolution" value={resolutionText} onChange={(event) => setResolutionText(event.target.value)} placeholder="Describe the decision, action, and expected timing." required maxLength={10_000} /></div>}
        {showMessage && <div className="field-block"><label htmlFor="transition-message">{complaint.status === COMPLAINT_STATUS.NEEDS_INFO ? "Your reply" : "Information requested"}</label><textarea id="transition-message" value={actionNote} onChange={(event) => setActionNote(event.target.value)} placeholder="Write a clear message for the other party." required maxLength={10_000} /></div>}
        {showReason && <div className="field-block"><label htmlFor="transition-reason">{selectedTarget === COMPLAINT_STATUS.CLOSED ? "Reason for rejection" : "Rework note"}</label><textarea id="transition-reason" value={actionNote} onChange={(event) => setActionNote(event.target.value)} placeholder="Explain this decision." required maxLength={10_000} /></div>}
        {transition.error && <p className="workflow-form-error" role="alert">{transition.error.message}</p>}<div className="workflow-form-footer"><span><Clock3 size={14} /> Saved to the case timeline</span><Button type="submit" disabled={transition.isPending}>{transition.isPending ? "Saving…" : "Confirm action"}</Button></div>
      </form>}</section>
      <section className="panel">
        <div className="panel-heading"><div><h2>People on this case</h2><p>Identity appears only when access is granted</p></div></div>
        {identityQuery.isLoading ? <div className="complaint-loading" aria-live="polite">Checking identity access…</div> : identityQuery.data?.participants.length ? identityQuery.data.participants.map((person) => <div className="person-row" key={`${person.kind}-${person.email}`}><span className="avatar-mark small-avatar">{person.name.slice(0, 1).toUpperCase()}</span><span><b>{person.kind === "complainer" ? "Complainer" : "Co-signer"}</b><small>{person.name} · {person.title ?? "Student"} · {person.email}</small></span><UserRound size={15} /></div>) : <div className="person-row"><span className="avatar-mark small-avatar">C</span><span><b>Complainer</b><small>{identityQuery.error ? "Identity is not available to this account" : "Identity protected"}</small></span><LockKeyhole size={15} /></div>}
        <div className="person-row"><span className="avatar-mark small-avatar">{complaint.ownerName?.slice(0, 1).toUpperCase() ?? "O"}</span><span><b>Overall owner</b><small>{complaint.ownerName ? `${complaint.ownerName} · ${complaint.ownerRole}${complaint.ownerMemberRole ? ` · ${complaint.ownerMemberRole.replaceAll("_", " ")}` : ""}` : complaint.ownerRole}</small></span><UserRound size={15} /></div>
        {complaint.tasks.filter((task) => task.assigneeName).map((task) => <div className="person-row" key={`assignee-${task.id}`}><span className="avatar-mark small-avatar">{task.assigneeName!.slice(0, 1).toUpperCase()}</span><span><b>{task.assigneeRole ?? "Assigned Resolver"}</b><small>{task.assigneeName}{task.assigneeTitle ? ` · ${task.assigneeTitle}` : ""}{task.assigneeMemberRole ? ` · ${task.assigneeMemberRole.replaceAll("_", " ")}` : ""}</small></span><UserRound size={15} /></div>)}
      </section>
      <section className="panel attachment-note"><span className="detail-icon"><ShieldCheck size={16} /></span><div><b>Privacy at every step</b><p>Only authorized case participants can view complaint details and attachments. Identity reads are audited.</p></div></section></aside></div>
  </main>;
}
