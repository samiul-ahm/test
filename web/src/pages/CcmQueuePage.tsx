import { useEffect, useMemo, useState, type FormEvent } from "react";
import { AlertTriangle, ArrowDownToLine, ArrowRight, Check, ChevronDown, ChevronRight, CircleHelp, Clock3, FileText, GitMerge, Inbox, Search, ShieldCheck, UsersRound, X } from "lucide-react";
import { COMPLAINT_STATUS, PRIORITIES, dueDateFromPriority, type Priority } from "@cmp3/shared";
import { Button } from "../components/ui/button";
import { useCcmForwardComplaint, useCcmMergeCandidates, useCcmQueue, useCcmTransitionComplaint, useMergeComplaint, useSetCcmPriority } from "../hooks/complaints";

type ReviewAction = "priority" | "forward" | "merge" | "needs-info" | "reject";

function displayDate(value: string | null): string {
  if (!value) return "Not set";
  return new Intl.DateTimeFormat("en-US", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value));
}

export function CcmQueuePage() {
  const queueQuery = useCcmQueue();
  const queue = queueQuery.data?.items ?? [];
  const components = queueQuery.data?.components ?? [];
  const [selectedId, setSelectedId] = useState("");
  const [search, setSearch] = useState("");
  const [action, setAction] = useState<ReviewAction>("priority");
  const [priority, setPriority] = useState<Priority>("Medium");
  const [destination, setDestination] = useState("");
  const [destinationSearch, setDestinationSearch] = useState("");
  const [destinationOpen, setDestinationOpen] = useState(false);
  const [mergeTarget, setMergeTarget] = useState("");
  const [mergePickerOpen, setMergePickerOpen] = useState(false);
  const [mergeSearch, setMergeSearch] = useState("");
  const [rejectReason, setRejectReason] = useState("");
  const [moreInfoMessage, setMoreInfoMessage] = useState("");
  const [notice, setNotice] = useState("");

  const visibleQueue = useMemo(() => queue.filter((item) => `${item.trackingId} ${item.title} ${item.status}`.toLowerCase().includes(search.toLowerCase())), [queue, search]);
  const selected = visibleQueue.find((item) => item.trackingId === selectedId) ?? visibleQueue[0] ?? null;
  const selectedDestination = components.find((component) => component.id === destination) ?? null;
  const destinationGroups = useMemo(() => {
    const matching = components.filter((component) => `${component.name} ${component.category} ${component.seniorResolverTitle}`.toLowerCase().includes(destinationSearch.trim().toLowerCase()));
    return (["Academic", "Administration"] as const).map((category) => ({ category, components: matching.filter((component) => component.category === category) })).filter((group) => group.components.length > 0);
  }, [components, destinationSearch]);
  useEffect(() => {
    if (selected) setPriority(selected.priority ?? "Medium");
  }, [selected?.trackingId]);
  const candidatesQuery = useCcmMergeCandidates(selected?.trackingId ?? "", action === "merge" && selected !== null);
  const candidates = candidatesQuery.data?.items ?? [];
  const matchingCandidates = useMemo(() => {
    const query = mergeSearch.trim().toLowerCase();
    if (!query) return candidates;
    return candidates.filter((candidate) => `${candidate.trackingId} ${candidate.title} ${candidate.component} ${candidate.status}`.toLowerCase().includes(query));
  }, [candidates, mergeSearch]);
  const selectedCandidate = candidates.find((candidate) => candidate.trackingId === mergeTarget) ?? null;
  const priorityMutation = useSetCcmPriority(selected?.trackingId ?? "");
  const forwardMutation = useCcmForwardComplaint(selected?.trackingId ?? "");
  const mergeMutation = useMergeComplaint(selected?.trackingId ?? "");
  const transitionMutation = useCcmTransitionComplaint(selected?.trackingId ?? "");
  const isPending = priorityMutation.isPending || forwardMutation.isPending || mergeMutation.isPending || transitionMutation.isPending;
  const counts = {
    total: queue.length,
    flagged: queue.filter((item) => item.flaggedAlreadyRaised).length,
    coSigners: queue.reduce((sum, item) => sum + item.coSignerCount, 0),
  };

  function chooseCase(item: (typeof queue)[number]) {
    setSelectedId(item.trackingId);
    setPriority(item.priority ?? "Medium");
    setDestination("");
    setDestinationSearch("");
    setDestinationOpen(false);
    setMergeTarget("");
    setMergePickerOpen(false);
    setMergeSearch("");
    setRejectReason("");
    setMoreInfoMessage("");
    setNotice("");
    setAction("priority");
  }

  async function submitAction(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selected) return;
    setNotice("");
    try {
      if (action === "priority") {
        await priorityMutation.mutateAsync({ priority });
        setNotice(`${priority} priority saved and the due date was updated.`);
      } else if (action === "forward" && destination) {
        await forwardMutation.mutateAsync({ componentId: destination });
        setNotice(`${selected.trackingId} was forwarded. CCM access is now limited to routing metadata.`);
        setSelectedId("");
      } else if (action === "merge" && mergeTarget) {
        const survivor = candidates.find((candidate) => candidate.trackingId === mergeTarget);
        await mergeMutation.mutateAsync({ survivorTrackingId: mergeTarget });
        setNotice(`${selected.trackingId} was merged into ${survivor?.trackingId ?? mergeTarget}.${selected.flaggedAlreadyRaised ? " The complainer joined as a co-signer." : ""}`);
        setSelectedId("");
      } else if (action === "needs-info" && moreInfoMessage.trim()) {
        await transitionMutation.mutateAsync({ to: COMPLAINT_STATUS.NEEDS_INFO, payload: { message: moreInfoMessage.trim() } });
        setNotice(`A request for more information was sent for ${selected.trackingId}.`);
        setSelectedId("");
      } else if (action === "reject" && rejectReason.trim()) {
        await transitionMutation.mutateAsync({ to: COMPLAINT_STATUS.CLOSED, payload: { outcome: "Rejected", reason: rejectReason.trim() } });
        setNotice(`${selected.trackingId} was rejected and closed.`);
        setSelectedId("");
      }
    } catch (error) {
      setNotice(error instanceof Error ? error.message : "The action could not be completed. Refresh and try again.");
    }
  }

  const tabs: { id: ReviewAction; label: string; icon: typeof Clock3 }[] = [
    { id: "priority", label: "Priority", icon: Clock3 },
    { id: "forward", label: "Forward", icon: ArrowRight },
    { id: "merge", label: "Merge", icon: GitMerge },
    { id: "needs-info", label: "Request info", icon: FileText },
    { id: "reject", label: "Reject", icon: X },
  ];

  return <main className="page-shell ccm-queue-page">
    <div className="page-heading ccm-page-heading"><div><span className="eyebrow"><i className="eyebrow-dot" />CCM WORKSPACE</span><h1>CCM triage queue</h1><p>Review reports that need help finding the right team, then route or resolve possible duplicates.</p></div><span className="ccm-role-chip"><ShieldCheck size={14} /> CCM review</span></div>
    <div className="ccm-stat-grid" aria-label="Queue summary">
      <div className="ccm-stat-card"><span className="ccm-stat-icon"><Inbox size={17} /></span><div><strong>{counts.total}</strong><small>Cases to review</small></div></div>
      <div className="ccm-stat-card"><span className="ccm-stat-icon ccm-stat-icon-warning"><AlertTriangle size={17} /></span><div><strong>{counts.flagged}</strong><small>Already raised flags</small></div></div>
      <div className="ccm-stat-card"><span className="ccm-stat-icon ccm-stat-icon-success"><UsersRound size={17} /></span><div><strong>{counts.coSigners}</strong><small>Co-signers across queue</small></div></div>
    </div>
    {notice && <div className="ccm-notice" role="status"><Check size={16} /><span>{notice}</span><button type="button" aria-label="Dismiss message" onClick={() => setNotice("")}><X size={15} /></button></div>}
    <div className="ccm-layout">
      <section className="panel ccm-queue-panel" aria-label="Cases awaiting CCM review">
        <div className="panel-heading ccm-queue-heading"><div><h2>Awaiting review</h2><p>{visibleQueue.length} of {queue.length} cases · oldest first</p></div><label className="ccm-search"><Search size={14} /><input aria-label="Search queue" placeholder="Search cases" value={search} onChange={(event) => setSearch(event.target.value)} /></label></div>
        <div className="ccm-case-list" aria-label="Cases awaiting CCM review">
          {visibleQueue.map((item) => <button type="button" aria-pressed={selected?.id === item.id} className={`ccm-case-row ${selected?.id === item.id ? "is-selected" : ""}`} key={item.id} onClick={() => chooseCase(item)}>
            <div className="ccm-case-row-top"><strong>{item.trackingId}</strong><span>{displayDate(item.createdAt)}</span></div>
            <h3>{item.title}</h3>
            <div className="ccm-case-badges"><span className="ccm-category-badge"><CircleHelp size={12} />Not sure</span>{item.flaggedAlreadyRaised && <span className="ccm-flag-badge"><AlertTriangle size={12} />Already raised</span>}{item.coSignerCount > 0 && <span className="ccm-cosigner-badge"><UsersRound size={12} />{item.coSignerCount} co-signer{item.coSignerCount === 1 ? "" : "s"}</span>}</div>
            <div className="ccm-case-row-foot"><span>{item.status}</span>{item.priority && <span className={`priority-label priority-${item.priority.toLowerCase()}`}>{item.priority}</span>}<ChevronRight size={15} /></div>
          </button>)}
          {queueQuery.isLoading && <div className="complaint-empty"><Clock3 size={19} /><strong>Loading CCM queue</strong><p>Fetching cases assigned to CCM.</p></div>}
          {queueQuery.isError && <div className="complaint-empty"><AlertTriangle size={19} /><strong>Couldn’t load the CCM queue</strong><p>{queueQuery.error.message}</p><Button variant="secondary" onClick={() => void queueQuery.refetch()}>Try again</Button></div>}
          {!queueQuery.isLoading && !queueQuery.isError && !visibleQueue.length && <div className="complaint-empty"><Search size={19} /><strong>{queue.length ? "No cases found" : "Queue cleared"}</strong><p>{queue.length ? "Try a different search." : "There are no cases awaiting CCM review."}</p></div>}
        </div>
        <div className="ccm-queue-foot"><span><span className="ccm-live-dot" /> Queue refreshed just now</span><button type="button" className="ccm-refresh" onClick={() => void queueQuery.refetch()}>Refresh</button></div>
      </section>

      {selected ? <section className="ccm-review-column" aria-label={`Review ${selected.trackingId}`}>
        <article className="panel ccm-case-detail">
          <div className="ccm-detail-top"><div><span className="eyebrow">CASE {selected.trackingId}</span><h2>{selected.title}</h2><p>Received {displayDate(selected.createdAt)} <span aria-hidden="true">·</span> Submitted by student</p></div><span className="ccm-category-badge"><CircleHelp size={12} />Not sure</span></div>
          {selected.flaggedAlreadyRaised && <div className="ccm-flag-callout"><AlertTriangle size={16} /><span><strong>Student marked this as already raised</strong><small>Review possible duplicates before forwarding.</small></span></div>}
          <div className="ccm-description-block"><div className="ccm-description-title"><FileText size={15} /><strong>Complaint details</strong></div><p>{selected.description}</p></div>
          <div className="ccm-case-meta"><div><small>Current owner</small><strong>CCM</strong></div><div><small>Status</small><strong>{selected.status}</strong></div><div><small>Due date</small><strong>{displayDate(selected.dueDate)}</strong></div></div>
        </article>

        <article className="panel ccm-actions-panel">
          <div className="panel-heading"><div><h2>Review and decide</h2><p>Choose an action for this case.</p></div></div>
          <div className="ccm-action-tabs" role="tablist" aria-label="Case review action">{tabs.map(({ id, label, icon: Icon }) => <button type="button" role="tab" aria-selected={action === id} className={action === id ? "is-active" : ""} key={id} onClick={() => { setAction(id); setDestinationOpen(false); setNotice(""); }}><Icon size={14} />{label}</button>)}</div>
          <form className="ccm-action-form" onSubmit={(event) => void submitAction(event)}>
            {action === "priority" && <div className="ccm-action-content"><div className="ccm-action-intro"><span className="ccm-action-icon"><Clock3 size={16} /></span><div><strong>Set priority and due date</strong><p>Choose the urgency for CCM review.</p></div></div><label className="field-block"><span>Priority</span><select value={priority} onChange={(event) => setPriority(event.target.value as Priority)}>{PRIORITIES.map((value) => <option key={value}>{value}</option>)}</select></label><div className="ccm-due-preview"><Clock3 size={15} /><span><small>Due date preview</small><strong>{displayDate(dueDateFromPriority(priority).toISOString())}</strong></span></div><Button type="submit" disabled={isPending}>{isPending ? "Saving…" : selected.status === COMPLAINT_STATUS.SUBMITTED ? "Set priority and triage" : "Update priority"}</Button></div>}
            {action === "forward" && <div className="ccm-action-content"><div className="ccm-action-intro"><span className="ccm-action-icon"><ArrowDownToLine size={16} /></span><div><strong>Forward to a component</strong><p>The component’s Senior Resolver will become the case Owner.</p></div></div><div className="ccm-forward-picker"><span className="ccm-forward-label" id="ccm-forward-label">Destination component</span><button type="button" className={`ccm-forward-trigger ${destinationOpen ? "is-open" : ""}`} aria-haspopup="listbox" aria-expanded={destinationOpen} aria-controls="ccm-forward-options" aria-labelledby="ccm-forward-label" onClick={() => { setDestinationOpen((open) => !open); setDestinationSearch(""); }}><span>{selectedDestination ? selectedDestination.name : "Choose a component"}</span><ChevronDown size={16} /></button>{destinationOpen && <div className="ccm-forward-menu" id="ccm-forward-options"><label className="ccm-forward-search"><Search size={15} /><input autoFocus aria-label="Search destination components" placeholder="Search components or titles" value={destinationSearch} onChange={(event) => setDestinationSearch(event.target.value)} onKeyDown={(event) => { if (event.key === "Escape") setDestinationOpen(false); }} /></label><div className="ccm-forward-options" role="listbox" aria-label="Destination components">{destinationGroups.map((group) => <div className="ccm-forward-group" key={group.category}><span className="ccm-forward-group-title">{group.category}</span>{group.components.map((component) => <button type="button" role="option" aria-selected={destination === component.id} className={`ccm-forward-option ${destination === component.id ? "is-selected" : ""}`} key={component.id} onClick={() => { setDestination(component.id); setDestinationSearch(""); setDestinationOpen(false); }}><span><strong>{component.name}</strong><small>{component.seniorResolverTitle} · Senior Resolver</small></span>{destination === component.id && <Check size={16} />}</button>)}</div>)}{!destinationGroups.length && <p className="ccm-forward-empty">No matching components. Try another search.</p>}</div></div>}</div>{selectedDestination && <div className="ccm-forward-preview"><span className="ccm-forward-preview-icon"><ArrowRight size={15} /></span><span><small>Selected destination · {selectedDestination.category}</small><strong>{selectedDestination.name}</strong><small>New Owner: {selectedDestination.seniorResolverTitle}</small></span></div>}{!selected.priority && <div className="ccm-action-note"><Clock3 size={15} />Set a priority before routing so the case has a due date.</div>}<div className="ccm-action-note"><ShieldCheck size={15} />The student will be notified after the case is routed.</div><Button type="submit" disabled={!destination || !selected.priority || isPending}>{isPending ? "Forwarding…" : "Forward case"}</Button></div>}
            {action === "merge" && <div className="ccm-action-content"><div className="ccm-action-intro"><span className="ccm-action-icon"><GitMerge size={16} /></span><div><strong>Merge with an existing case</strong><p>Choose the complaint that will continue as the surviving case.</p></div></div>
              <div className="ccm-merge-picker-field"><span className="ccm-forward-label" id="ccm-merge-label">Surviving complaint</span><Button type="button" variant="secondary" className="ccm-merge-picker-trigger" aria-haspopup="dialog" onClick={() => { setMergeSearch(""); setMergePickerOpen(true); }}><Search size={15} />{selectedCandidate ? `Change survivor · ${selectedCandidate.trackingId}` : "Search complaints"}<ChevronDown size={15} /></Button></div>
              {candidatesQuery.isLoading && <p className="ccm-no-merge-candidates" role="status">Loading possible surviving cases…</p>}
              {candidatesQuery.isError && <div className="ccm-merge-empty" role="alert"><strong>Couldn’t load merge candidates</strong><span>Try again to find a complaint to keep as the survivor.</span><Button type="button" variant="secondary" onClick={() => void candidatesQuery.refetch()}>Try again</Button></div>}
              {!candidatesQuery.isLoading && !candidatesQuery.isError && !candidates.length && <div className="ccm-merge-empty"><strong>No eligible survivor complaints</strong><span>There are no open complaints available to merge into.</span></div>}
              {selectedCandidate && <div className="ccm-merge-selected"><span className="ccm-merge-selected-icon"><GitMerge size={15} /></span><span><small>Selected survivor · {selectedCandidate.status}</small><strong>{selectedCandidate.trackingId} · {selectedCandidate.title}</strong><small>{selectedCandidate.component} · {selectedCandidate.coSignerCount} co-signer{selectedCandidate.coSignerCount === 1 ? "" : "s"}</small></span><button type="button" aria-label="Clear selected survivor" onClick={() => setMergeTarget("")}><X size={15} /></button></div>}
              {selectedCandidate && <div className="ccm-action-note"><GitMerge size={15} />This complaint will remain active. The duplicate’s history will be preserved.</div>}
              {selected.flaggedAlreadyRaised && <div className="ccm-action-note"><UsersRound size={15} />The student who flagged this case will join as a co-signer.</div>}
              <Button type="submit" disabled={!mergeTarget || isPending}>{isPending ? "Merging…" : "Merge duplicate"}</Button>
            </div>}
            {action === "needs-info" && <div className="ccm-action-content"><div className="ccm-action-intro"><span className="ccm-action-icon"><FileText size={16} /></span><div><strong>Request more information</strong><p>The student can reply to continue this case.</p></div></div><label className="field-block"><span>Message to student</span><textarea required minLength={1} maxLength={10000} value={moreInfoMessage} onChange={(event) => setMoreInfoMessage(event.target.value)} placeholder="Explain what information would help CCM route or review this case." /></label><Button type="submit" disabled={!moreInfoMessage.trim() || isPending}>{isPending ? "Sending…" : "Request information"}</Button></div>}
            {action === "reject" && <div className="ccm-action-content"><div className="ccm-action-intro"><span className="ccm-action-icon ccm-action-icon-error"><X size={16} /></span><div><strong>Reject this complaint</strong><p>Provide a clear reason for the student.</p></div></div><label className="field-block"><span>Reason for rejection</span><textarea required minLength={10} maxLength={10000} value={rejectReason} onChange={(event) => setRejectReason(event.target.value)} placeholder="Explain why this report cannot proceed." /></label><div className="ccm-action-note ccm-reject-note"><AlertTriangle size={15} />The complaint will close with a rejected outcome.</div><Button type="submit" disabled={rejectReason.trim().length < 10 || isPending}>{isPending ? "Rejecting…" : "Reject complaint"}</Button></div>}
          </form>
        </article>
      </section> : <section className="panel ccm-empty-review"><Inbox size={22} /><h2>{queueQuery.isLoading ? "Loading queue" : "No case selected"}</h2><p>Select a case to review its details and available actions.</p></section>}
    </div>
    {mergePickerOpen && selected && <div className="ownership-dialog-backdrop ccm-merge-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setMergePickerOpen(false); }} onKeyDown={(event) => { if (event.key === "Escape") setMergePickerOpen(false); }}><section className="ownership-dialog ccm-merge-dialog" role="dialog" aria-modal="true" aria-labelledby="ccm-merge-dialog-title" aria-describedby="ccm-merge-dialog-description"><div className="panel-heading"><div><h3 id="ccm-merge-dialog-title">Choose a surviving complaint</h3><p id="ccm-merge-dialog-description">Select the existing complaint that should stay active after this duplicate is merged.</p></div><Button variant="ghost" aria-label="Close complaint search" onClick={() => setMergePickerOpen(false)}><X size={17} /></Button></div>
      <label className="ccm-merge-search"><Search size={16} /><input autoFocus aria-label="Search eligible complaints" placeholder="Search tracking ID, title, or component" value={mergeSearch} onChange={(event) => setMergeSearch(event.target.value)} /></label>
      {candidatesQuery.isError ? <div className="ccm-merge-empty" role="alert"><strong>Couldn’t load complaints</strong><span>Retry the search or close this window.</span><Button type="button" variant="secondary" onClick={() => void candidatesQuery.refetch()}>Try again</Button></div> : <div className="ccm-merge-results" role="listbox" aria-label="Eligible survivor complaints" aria-busy={candidatesQuery.isLoading}>
        {candidatesQuery.isLoading && <p className="ccm-merge-list-state" role="status">Loading possible surviving cases…</p>}
        {!candidatesQuery.isLoading && matchingCandidates.map((candidate) => <button type="button" role="option" aria-selected={mergeTarget === candidate.trackingId} className={`ccm-merge-option ${mergeTarget === candidate.trackingId ? "is-selected" : ""}`} key={candidate.id} onClick={() => setMergeTarget(candidate.trackingId)}><span className="ccm-merge-option-main"><span className="ccm-merge-option-top"><strong>{candidate.trackingId}</strong><span className="ccm-merge-status">{candidate.status}</span></span><span className="ccm-merge-option-title">{candidate.title}</span><span className="ccm-merge-option-meta">{candidate.component}<span aria-hidden="true">·</span>{candidate.coSignerCount} co-signer{candidate.coSignerCount === 1 ? "" : "s"}</span></span><span className="ccm-merge-radio" aria-hidden="true">{mergeTarget === candidate.trackingId && <Check size={14} />}</span></button>)}
        {!candidatesQuery.isLoading && !matchingCandidates.length && <p className="ccm-merge-list-state">{candidates.length ? `No complaints match “${mergeSearch.trim()}”. Try another tracking ID, title, or component.` : "No eligible survivor complaints are available."}</p>}
      </div>}
      <div className="ownership-dialog-footer"><Button variant="secondary" onClick={() => setMergePickerOpen(false)}>Cancel</Button><Button disabled={!mergeTarget || candidatesQuery.isError} onClick={() => setMergePickerOpen(false)}>Use selected complaint</Button></div>
    </section></div>}
  </main>;
}
