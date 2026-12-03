"use client";

import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import { categories, statuses, type Category, type SpendFollowup, type Status } from "@/lib/types";

const categoryNames: Record<Category, string> = {
  missing_receipt: "Missing receipt",
  unusual_spend: "Unusual spend",
  possible_duplicate: "Possible duplicate",
  subscription_renewal: "Subscription renewal",
  other: "Other",
};
const statusNames: Record<Status, string> = { open: "Open", in_progress: "In progress", resolved: "Resolved" };

type Draft = Omit<SpendFollowup, "id" | "created_at" | "updated_at">;
const blankDraft = (): Draft => ({ category: "missing_receipt", title: "", description: "", merchant: "", amount: null, currency: "INR", team: "", owner: "", due_date: "", status: "open" });

function Icon({ name, size = 18 }: { name: string; size?: number }) {
  const common = { width: size, height: size, viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: 1.7, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (name === "grid") return <svg {...common}><rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/></svg>;
  if (name === "inbox") return <svg {...common}><rect x="3" y="4" width="18" height="16" rx="2.5"/><path d="M3 13h5l1.7 2h4.6l1.7-2h5"/></svg>;
  if (name === "calendar") return <svg {...common}><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/></svg>;
  if (name === "check") return <svg {...common}><circle cx="12" cy="12" r="9"/><path d="m8 12 2.5 2.5L16.5 9"/></svg>;
  if (name === "arrow") return <svg {...common}><path d="M5 12h14M13 6l6 6-6 6"/></svg>;
  if (name === "plus") return <svg {...common}><path d="M12 5v14M5 12h14"/></svg>;
  if (name === "search") return <svg {...common}><circle cx="10.8" cy="10.8" r="6.8"/><path d="m16 16 4.5 4.5"/></svg>;
  if (name === "dots") return <svg {...common}><circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/></svg>;
  if (name === "close") return <svg {...common}><path d="m6 6 12 12M18 6 6 18"/></svg>;
  return <svg {...common}><path d="M5 7h14M5 12h14M5 17h14"/></svg>;
}

function formatDate(value: string | null) {
  if (!value) return "No due date";
  return new Intl.DateTimeFormat("en-IN", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${value.slice(0, 10)}T00:00:00Z`));
}
function localDate(date: Date) {
  return new Date(date.getTime() - date.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
}
function formatAmount(record: SpendFollowup) {
  if (record.amount == null) return "—";
  try { return new Intl.NumberFormat("en-IN", { style: "currency", currency: record.currency || "INR", maximumFractionDigits: 2 }).format(record.amount); }
  catch { return `${record.amount} ${record.currency ?? ""}`.trim(); }
}
function initial(value: string | null) {
  return value?.split(/\s+/).map((part) => part[0]).join("").slice(0, 2).toUpperCase() || "—";
}

export default function Dashboard() {
  const [records, setRecords] = useState<SpendFollowup[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [query, setQuery] = useState("");
  const [selected, setSelected] = useState<SpendFollowup | null>(null);
  const [creating, setCreating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState("");
  const [activeNav, setActiveNav] = useState("followups");

  const load = useCallback(async () => {
    try {
      setError("");
      const response = await fetch("/api/followups?limit=50", { cache: "no-store" });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.error || "Could not load follow-ups");
      setRecords(payload.records);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load follow-ups");
    } finally { setLoading(false); }
  }, []);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => { if (!toast) return; const timer = setTimeout(() => setToast(""), 3200); return () => clearTimeout(timer); }, [toast]);

  const today = localDate(new Date());
  const counts = useMemo(() => ({
    open: records.filter((item) => item.status !== "resolved").length,
    overdue: records.filter((item) => item.status !== "resolved" && item.due_date && item.due_date < today).length,
    resolved: records.filter((item) => item.status === "resolved").length,
  }), [records, today]);
  const visibleRecords = useMemo(() => records.filter((item) => {
    const matchesStatus = statusFilter === "all" || item.status === statusFilter;
    const matchesCategory = categoryFilter === "all" || item.category === categoryFilter;
    const term = query.toLowerCase().trim();
    const matchesQuery = !term || [item.title, item.merchant, item.team, item.owner].some((value) => value?.toLowerCase().includes(term));
    return matchesStatus && matchesCategory && matchesQuery;
  }), [records, statusFilter, categoryFilter, query]);

  async function saveRecord(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSaving(true);
    const form = new FormData(event.currentTarget);
    const selectedRecord = selected;
    const payload: Record<string, unknown> = {
      category: form.get("category"), title: form.get("title"), description: form.get("description") || null,
      merchant: form.get("merchant") || null, amount: form.get("amount") ? Number(form.get("amount")) : null,
      currency: form.get("currency") || null, team: form.get("team") || null, owner: form.get("owner") || null,
      due_date: form.get("due_date") || null,
    };
    if (selectedRecord) payload.status = form.get("status");
    try {
      const response = selectedRecord
        ? await fetch(`/api/followups/${selectedRecord.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) })
        : await fetch("/api/followups", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error || "Could not save changes");
      await load();
      setSelected(null); setCreating(false);
      setToast(selectedRecord ? "Follow-up updated" : "Follow-up added to the queue");
    } catch (err) { setToast(err instanceof Error ? err.message : "Could not save changes"); }
    finally { setSaving(false); }
  }

  function openNew() { setSelected(null); setCreating(true); }
  function openRecord(record: SpendFollowup) { setCreating(false); setSelected(record); }
  function navigate(view: "overview" | "followups" | "open" | "resolved") {
    setActiveNav(view);
    if (view === "overview") {
      setStatusFilter("all"); setCategoryFilter("all"); setQuery("");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setCategoryFilter("all"); setQuery("");
    setStatusFilter(view === "open" || view === "resolved" ? view : "all");
    document.getElementById("followup-queue")?.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  return <main className="app-shell">
    <aside className="sidebar">
      <a className="brand" href="#top" aria-label="SpendOps home"><span className="brand-mark"><span/><span/><span/><span/></span><span>spend<span className="brand-light">ops</span></span></a>
      <div className="workspace-label">WORKSPACE</div>
      <button className="workspace-switch"><span className="workspace-avatar">N</span><span><b>Northstar Studio</b><small>Finance workspace</small></span><span className="chevron">⌄</span></button>
      <div className="side-group-label">OPERATIONS</div>
      <nav className="side-nav" aria-label="Main navigation">
        <button className={`side-link ${activeNav === "overview" ? "active" : ""}`} onClick={() => navigate("overview")}><Icon name="grid"/> Overview</button>
        <button className={`side-link ${activeNav === "followups" ? "active" : ""}`} onClick={() => navigate("followups")}><Icon name="inbox"/> Follow-ups <span className="side-count">{counts.open}</span></button>
        <button className={`side-link ${activeNav === "open" ? "active" : ""}`} onClick={() => navigate("open")}><Icon name="calendar"/> Open items</button>
        <button className={`side-link ${activeNav === "resolved" ? "active" : ""}`} onClick={() => navigate("resolved")}><Icon name="check"/> Resolved</button>
      </nav>
      <div className="sidebar-bottom">
        <div className="demo-note"><span className="demo-dot"/> Demo workspace <span className="demo-spark">✦</span><p>Fictional records for demonstration only.</p></div>
        <div className="profile"><span className="profile-avatar">AM</span><span><b>Alex Morgan</b><small>Finance team</small></span><button aria-label="More profile options" className="icon-button"><Icon name="dots"/></button></div>
      </div>
    </aside>

    <section className="main-panel" id="top">
      <header className="topbar"><div className="breadcrumbs"><span>Workspace</span><span className="slash">/</span><b>Follow-ups</b></div><div className="topbar-right"><span className="sync-label"><span className="sync-dot"/> All changes saved</span><button className="avatar-small" aria-label="Account">AM</button></div></header>
      <div className="content">
        <div className="page-heading"><div><div className="eyebrow"><span className="eyebrow-line"/> SPEND OPERATIONS</div><h1>{activeNav === "overview" ? "Overview" : "Follow-ups"}</h1><p className="page-subtitle">{activeNav === "overview" ? "A clear snapshot of your follow-up queue." : "Keep every loose end moving forward."}</p></div><button className="primary-button" onClick={openNew}><Icon name="plus" size={17}/> New follow-up</button></div>

        <div className="summary-grid">
          <article className="summary-card"><div className="summary-top"><span className="summary-icon lavender"><Icon name="inbox"/></span><span className="summary-overline">ACTIVE QUEUE</span><span className="summary-arrow"><Icon name="arrow" size={16}/></span></div><div className="summary-bottom"><div><strong>{counts.open}</strong><span>Open follow-ups</span></div><span className="summary-foot">Across all teams</span></div><div className="card-accent accent-lavender"/></article>
          <article className="summary-card"><div className="summary-top"><span className="summary-icon peach"><Icon name="calendar"/></span><span className="summary-overline">NEEDS ATTENTION</span><span className="summary-arrow"><Icon name="arrow" size={16}/></span></div><div className="summary-bottom"><div><strong>{counts.overdue}</strong><span>Past due</span></div><span className="summary-foot">Open items only</span></div><div className="card-accent accent-peach"/></article>
          <article className="summary-card"><div className="summary-top"><span className="summary-icon mint"><Icon name="check"/></span><span className="summary-overline">COMPLETED</span><span className="summary-arrow"><Icon name="arrow" size={16}/></span></div><div className="summary-bottom"><div><strong>{counts.resolved}</strong><span>Resolved items</span></div><span className="summary-foot">Nice work, team</span></div><div className="card-accent accent-mint"/></article>
        </div>

        {activeNav === "overview" ? <section className="overview-panel"><div><div className="queue-kicker">YOUR WORKSPACE</div><h2>Keep the next step visible</h2><p>{counts.open} open follow-ups · {counts.overdue} past due · {counts.resolved} resolved</p></div><button className="primary-button" onClick={() => navigate("followups")}>Open follow-up queue <Icon name="arrow" size={16}/></button></section> : <section className="queue-section" id="followup-queue">
          <div className="queue-heading"><div><div className="queue-kicker">YOUR WORKSPACE</div><h2>Follow-up queue <span>{visibleRecords.length}</span></h2></div><button className="view-options"><Icon name="dots" size={17}/> <span>Options</span></button></div>
          <div className="filters">
            <div className="search-box"><Icon name="search" size={17}/><input aria-label="Search follow-ups" placeholder="Search follow-ups..." value={query} onChange={(e) => setQuery(e.target.value)}/><kbd>⌘ K</kbd></div>
            <label className="filter-select"><span className="filter-caption">STATUS</span><select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}><option value="all">All statuses</option>{statuses.map((status) => <option key={status} value={status}>{statusNames[status]}</option>)}</select></label>
            <label className="filter-select category-select"><span className="filter-caption">CATEGORY</span><select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}><option value="all">All categories</option>{categories.map((category) => <option key={category} value={category}>{categoryNames[category]}</option>)}</select></label>
          </div>

          <div className="table-wrap">
            <table><thead><tr><th>FOLLOW-UP</th><th>CATEGORY</th><th>TEAM</th><th>OWNER</th><th>DUE DATE</th><th>AMOUNT</th><th>STATUS</th><th/></tr></thead>
              <tbody>
                {loading ? <tr><td colSpan={8} className="state-cell"><div className="spinner"/> Loading follow-ups…</td></tr> : error ? <tr><td colSpan={8} className="state-cell error-state">{error} <button onClick={() => { setLoading(true); void load(); }}>Try again</button></td></tr> : visibleRecords.length === 0 ? <tr><td colSpan={8} className="state-cell empty-state"><span className="empty-icon"><Icon name="inbox" size={22}/></span><b>{records.length === 0 ? "Your queue is ready" : "No follow-ups match"}</b><span>{records.length === 0 ? "Create a follow-up to keep the next step visible." : "Try another search or adjust your filters."}</span>{records.length === 0 && <button className="text-action" onClick={openNew}>Create a follow-up <Icon name="arrow" size={14}/></button>}</td></tr> : visibleRecords.map((record) => {
                  const overdue = record.status !== "resolved" && record.due_date && record.due_date < today;
                  return <tr key={record.id} className="record-row" onClick={() => openRecord(record)} tabIndex={0} onKeyDown={(e) => { if (e.key === "Enter") openRecord(record); }}>
                    <td><div className="title-cell"><span className={`category-glyph glyph-${record.category}`}><Icon name={record.category === "subscription_renewal" ? "calendar" : record.category === "possible_duplicate" ? "dots" : record.category === "missing_receipt" ? "inbox" : "check"} size={16}/></span><span><b>{record.title}</b><small>{record.merchant || "No merchant"}</small></span></div></td>
                    <td><span className="category-text">{categoryNames[record.category]}</span></td>
                    <td><span className="team-text">{record.team || "—"}</span></td>
                    <td><div className="owner-cell"><span className="owner-avatar">{initial(record.owner)}</span><span>{record.owner || "Unassigned"}</span></div></td>
                    <td><span className={`due-date ${overdue ? "overdue" : ""}`}>{overdue && <span className="overdue-dot"/>}{formatDate(record.due_date)}</span></td>
                    <td className="amount-cell">{formatAmount(record)}</td>
                    <td><span className={`status-pill status-${record.status}`}><span/>{statusNames[record.status]}</span></td>
                    <td><button className="row-more" onClick={(e) => { e.stopPropagation(); openRecord(record); }} aria-label={`Edit ${record.title}`}><Icon name="dots" size={18}/></button></td>
                  </tr>;
                })}
              </tbody>
            </table>
          </div>
          {!loading && !error && records.length > 0 && <div className="table-footer"><span>Showing <b>{visibleRecords.length}</b> of <b>{records.length}</b> follow-ups</span><span><i className="footer-live"/> Live workspace</span></div>}
        </section>}

        <footer className="page-footer"><span>SpendOps <span className="footer-sep">·</span> Built for the small details that keep things moving.</span><span>Demo workspace <span className="footer-sep">·</span> Synthetic data</span></footer>
      </div>
    </section>

    {(creating || selected) && <div className="modal-backdrop" onMouseDown={(e) => { if (e.target === e.currentTarget) { setCreating(false); setSelected(null); } }}>
      <section className="edit-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title"><header className="modal-header"><div><div className="modal-kicker">{selected ? "FOLLOW-UP DETAILS" : "NEW ITEM"}</div><h2 id="modal-title">{selected ? "Edit follow-up" : "Create follow-up"}</h2></div><button className="close-button" onClick={() => { setCreating(false); setSelected(null); }} aria-label="Close"><Icon name="close"/></button></header>
        <form onSubmit={saveRecord} className="edit-form"><div className="form-scroll"><label className="field wide"><span>Title <i>*</i></span><input required maxLength={120} name="title" defaultValue={selected?.title ?? ""} placeholder="e.g. Collect receipt for team workspace"/></label>
          <label className="field"><span>Category <i>*</i></span><select required name="category" defaultValue={selected?.category ?? "missing_receipt"}>{categories.map((category) => <option key={category} value={category}>{categoryNames[category]}</option>)}</select></label>
          <label className="field"><span>Status</span><select name="status" defaultValue={selected?.status ?? "open"} disabled={!selected}>{statuses.map((status) => <option key={status} value={status}>{statusNames[status]}</option>)}</select></label>
          <label className="field"><span>Merchant</span><input maxLength={120} name="merchant" defaultValue={selected?.merchant ?? ""} placeholder="Merchant name"/></label>
          <div className="field-pair"><label className="field"><span>Amount</span><input min="0" step="0.01" type="number" name="amount" defaultValue={selected?.amount ?? ""} placeholder="0.00"/></label><label className="field"><span>Currency</span><input minLength={3} maxLength={3} name="currency" defaultValue={selected?.currency ?? "INR"} placeholder="INR"/></label></div>
          <label className="field"><span>Team</span><input maxLength={100} name="team" defaultValue={selected?.team ?? ""} placeholder="e.g. Marketing"/></label>
          <label className="field"><span>Owner</span><input maxLength={100} name="owner" defaultValue={selected?.owner ?? ""} placeholder="Assign a teammate"/></label>
          <label className="field"><span>Due date</span><input type="date" name="due_date" defaultValue={selected?.due_date?.slice(0, 10) ?? ""}/></label>
          <label className="field wide"><span>Description</span><textarea rows={4} maxLength={2000} name="description" defaultValue={selected?.description ?? ""} placeholder="Add a little context for whoever picks this up…"/></label>
          {selected && <div className="record-meta">Created {formatDate(selected.created_at.slice(0, 10))}<span>·</span> ID {selected.id.slice(0, 8)}</div>}
        </div><footer className="modal-actions"><button type="button" className="cancel-button" onClick={() => { setCreating(false); setSelected(null); }}>Cancel</button><button className="primary-button" disabled={saving}>{saving ? "Saving…" : selected ? "Save changes" : "Create follow-up"}</button></footer></form>
      </section>
    </div>}
    {toast && <div className={`toast ${toast.includes("Could not") || toast.includes("required") || toast.includes("must") ? "toast-error" : ""}`}><span className="toast-check">✓</span>{toast}</div>}
  </main>;
}
