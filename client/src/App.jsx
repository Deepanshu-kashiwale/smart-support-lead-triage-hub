import { useEffect, useMemo, useState } from "react";
import { Activity, ArrowUpRight, Check, ChevronDown, CircleAlert, Clock3, Inbox, LoaderCircle, MessageSquareText, Plus, RefreshCw, Search, Send, ShieldCheck, Trash2, X } from "lucide-react";
import { api } from "./api";

const statuses = ["New", "Reviewed", "Resolved"];
const emptyForm = { name: "", email: "", phone: "", message: "" };

function Badge({ children, kind = "" }) {
  return <span className={`badge ${kind}`}>{children}</span>;
}

function App() {
  const [inquiries, setInquiries] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [filter, setFilter] = useState("All");
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState(null);
  const [selected, setSelected] = useState(null);

  async function loadInquiries() {
    setLoading(true);
    try {
      const data = await api.list();
      setInquiries(data.inquiries || []);
    } catch (error) {
      setNotice({ type: "error", text: error.message });
    } finally { setLoading(false); }
  }

  useEffect(() => { loadInquiries(); }, []);

  useEffect(() => {
    if (!notice) return;
    const timer = setTimeout(() => setNotice(null), 5000);
    return () => clearTimeout(timer);
  }, [notice]);

  const filtered = useMemo(() => inquiries.filter(item => {
    const matchesStatus = filter === "All" || item.status === filter;
    const term = search.trim().toLowerCase();
    const matchesSearch = !term || [item.name, item.email, item.message, item.category].some(v => String(v || "").toLowerCase().includes(term));
    return matchesStatus && matchesSearch;
  }), [inquiries, filter, search]);

  const counts = useMemo(() => ({
    total: inquiries.length,
    new: inquiries.filter(i => i.status === "New").length,
    high: inquiries.filter(i => i.urgency === "High").length,
    resolved: inquiries.filter(i => i.status === "Resolved").length
  }), [inquiries]);

  function changeField(event) {
    setForm(current => ({ ...current, [event.target.name]: event.target.value }));
  }

  async function handleSubmit(event) {
    event.preventDefault();
    setSubmitting(true);
    try {
      const result = await api.create(form);
      setForm(emptyForm);
      await loadInquiries();
      setNotice({
        type: result.aiFallback ? "warning" : "success",
        text: result.aiFallback
          ? "Inquiry saved. AI triage was unavailable, so it was sent for manual review."
          : "Inquiry submitted and AI triage completed."
      });
      setSelected(result.inquiry);
    } catch (error) {
      setNotice({ type: "error", text: error.message });
    } finally { setSubmitting(false); }
  }

  async function updateStatus(item, status) {
    try {
      const result = await api.updateStatus(item.id, status);
      setInquiries(current => current.map(i => i.id === item.id ? result.inquiry : i));
      setSelected(current => current?.id === item.id ? result.inquiry : current);
      setNotice({ type: "success", text: `Inquiry marked ${status.toLowerCase()}.` });
    } catch (error) { setNotice({ type: "error", text: error.message }); }
  }

  async function deleteInquiry(item) {
    if (!window.confirm(`Delete the inquiry from ${item.name}?`)) return;
    try {
      await api.remove(item.id);
      setInquiries(current => current.filter(i => i.id !== item.id));
      setSelected(null);
      setNotice({ type: "success", text: "Inquiry deleted." });
    } catch (error) { setNotice({ type: "error", text: error.message }); }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand"><div className="brand-mark"><MessageSquareText size={21} /></div><div><strong>Smart<span>Support</span></strong><small>A SUPPORT WORKSPACE</small></div></div>
        <div className="side-label">WORKSPACE</div>
        <div className="side-link active"><Inbox size={18} /> Inbox <span className="side-count">{counts.new}</span></div>
        <div className="side-link muted"><Activity size={18} /> Activity</div>
        <div className="sidebar-bottom"><div className="avatar">JD</div><div><strong>Demo workspace</strong><small>Support team</small></div><ChevronDown size={15} /></div>
      </aside>

      <main className="main-content">
        <header className="topbar"><div><div className="eyebrow">CUSTOMER OPERATIONS / INBOX</div><h1>Support inbox</h1><p>Turn every customer message into a clear next step.</p></div><button className="icon-button" onClick={loadInquiries} title="Refresh"><RefreshCw size={17} /></button></header>

        {notice && <div className={`notice ${notice.type}`}><span>{notice.type === "error" ? <CircleAlert size={17} /> : <Check size={17} />}</span>{notice.text}<button onClick={() => setNotice(null)}><X size={16} /></button></div>}

        <section className="stats-grid">
          <Stat icon={<Inbox />} label="Total inquiries" value={counts.total} detail="All customer messages" />
          <Stat icon={<Clock3 />} label="Needs attention" value={counts.new} detail="Waiting for review" />
          <Stat icon={<CircleAlert />} label="High urgency" value={counts.high} detail="Prioritize these first" />
          <Stat icon={<ShieldCheck />} label="Resolved" value={counts.resolved} detail="Successfully handled" />
        </section>

        <section className="workspace-grid">
          <div className="panel inbox-panel">
            <div className="panel-heading"><div><h2>All inquiries</h2><p>Review and manage incoming customer messages.</p></div><span className="total-pill">{filtered.length} results</span></div>
            <div className="toolbar">
              <div className="search-box"><Search size={16} /><input value={search} onChange={e => setSearch(e.target.value)} placeholder="Search name, email or message..." /></div>
              <div className="filter-tabs">{["All", ...statuses].map(s => <button key={s} className={filter === s ? "selected" : ""} onClick={() => setFilter(s)}>{s}</button>)}</div>
            </div>

            {loading ? <div className="empty-state"><LoaderCircle className="spin" /> Loading inquiries...</div> :
              filtered.length === 0 ? <div className="empty-state"><Inbox size={28} /><strong>No inquiries found</strong><span>New customer messages will appear here.</span></div> :
              <div className="inquiry-list">{filtered.map(item => (
                <button className={`inquiry-row ${selected?.id === item.id ? "chosen" : ""}`} key={item.id} onClick={() => setSelected(item)}>
                  <div className="row-top"><div className="person"><div className="person-avatar">{item.name.charAt(0).toUpperCase()}</div><div><strong>{item.name}</strong><small>{item.email} · {formatDate(item.createdAt)}</small></div></div><Badge kind={item.urgency.toLowerCase()}>{item.urgency}</Badge></div>
                  <div className="row-message">{item.message}</div>
                  <div className="row-bottom"><Badge kind="category">{item.category}</Badge><Badge kind={`status-${item.status.toLowerCase()}`}>{item.status}</Badge></div>
                </button>
              ))}</div>
            }
          </div>

          <div className="right-column">
            <section className="panel form-panel">
              <div className="panel-heading"><div><div className="heading-icon"><Plus size={17} /></div><h2>New inquiry</h2><p>Capture a customer message to triage.</p></div></div>
              <form onSubmit={handleSubmit} className="inquiry-form">
                <label>Customer name<input name="name" value={form.name} onChange={changeField} placeholder="e.g. Priya Mehta" maxLength="120" required /></label>
                <div className="form-two"><label>Email address<input name="email" type="email" value={form.email} onChange={changeField} placeholder="name@company.com" maxLength="254" required /></label><label>Phone number<input name="phone" value={form.phone} onChange={changeField} placeholder="+91 98765 43210" maxLength="40" required /></label></div>
                <label>Customer message<textarea name="message" value={form.message} onChange={changeField} placeholder="What does the customer need help with?" rows="4" maxLength="10000" required /></label>
                <div className="ai-note"><span className="sparkle">✦</span><span><strong>AI-powered triage</strong><small>Category, urgency, summary and suggested reply are generated automatically.</small></span></div>
                <button className="submit-button" type="submit" disabled={submitting}>{submitting ? <><LoaderCircle className="spin" size={17} /> Processing...</> : <><Send size={16} /> Submit inquiry <ArrowUpRight size={16} /></>}</button>
              </form>
            </section>

            <section className="panel detail-panel">
              <div className="panel-heading"><div><h2>Inquiry details</h2><p>{selected ? `#${selected.id} · ${selected.name}` : "Select a message from the inbox."}</p></div></div>
              {selected ? <div className="detail-content">
                <div className="detail-badges"><Badge kind="category">{selected.category}</Badge><Badge kind={selected.urgency.toLowerCase()}>{selected.urgency} urgency</Badge></div>
                <div className="detail-block"><small>CUSTOMER MESSAGE</small><p>{selected.message}</p></div>
                <div className="detail-block"><small>AI SUMMARY</small><p>{selected.summary}</p></div>
                <div className="reply-box"><small><MessageSquareText size={13} /> SUGGESTED REPLY</small><p>{selected.suggestedReply}</p></div>
                {selected.aiFallback && <div className="fallback-note">Manual review recommended — AI triage used its fallback.</div>}
                <label className="status-select">Update status<select value={selected.status} onChange={e => updateStatus(selected, e.target.value)}>{statuses.map(s => <option key={s}>{s}</option>)}</select></label>
                <button className="delete-button" onClick={() => deleteInquiry(selected)}><Trash2 size={14} /> Delete inquiry</button>
              </div> : <div className="detail-empty"><MessageSquareText size={25} /><span>Choose an inquiry to see its AI analysis and suggested response.</span></div>}
            </section>
          </div>
        </section>
        <footer>Built for thoughtful customer support <span>•</span> Smart triage workspace</footer>
      </main>
    </div>
  );
}

function Stat({ icon, label, value, detail }) {
  return <div className="stat-card"><div className="stat-icon">{icon}</div><div className="stat-label">{label}</div><div className="stat-value">{value}</div><div className="stat-detail">{detail}</div></div>;
}

function formatDate(value) {
  return new Date(value).toLocaleString([], { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });
}


export default App;
