import React, { useState, useEffect, useMemo } from "react";
import {
  Users, FileText, IndianRupee, Bot, Settings, LayoutDashboard,
  Plus, X, Check, AlertTriangle, PauseCircle, PlayCircle, Send,
  Trash2, Edit3, Search, TrendingUp, Clock, Zap, ChevronRight,
  Sparkles, Phone, Mail, Calendar, Download, MessageCircle,
  ArrowUpDown, Tag, ChevronDown, ExternalLink
} from "lucide-react";
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip as RTooltip,
  ResponsiveContainer, PieChart, Pie, Cell
} from "recharts";

/* FONTS / THEME */
const FONT_IMPORT = `
@import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500;600&display=swap');
`;

const COLORS = {
  bg: "#0B0E14", panel: "#12161F", panel2: "#171C27", border: "#232A38",
  text: "#E7EAF0", sub: "#8B93A7", active: "#34D399", due: "#F5B14C",
  overdue: "#F0654A", suspended: "#EF4463", accent: "#7C9CFF", accent2: "#B98CFF",
};

const uid = () => Math.random().toString(36).slice(2, 10);
const todayISO = () => new Date().toISOString().slice(0, 10);
const nowStamp = () => new Date().toISOString();
const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 86400000);
const fmtINR = (n) => "₹" + Number(n || 0).toLocaleString("en-IN", { maximumFractionDigits: 0 });
const fmtDate = (d) => d ? new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" }) : "-";
const fmtDateTime = (d) => d ? new Date(d).toLocaleString("en-IN", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }) : "-";

const GRACE_DAYS = 5;
const STATUS_META = {
  active: { label: "Active", color: COLORS.active },
  due: { label: "Due", color: COLORS.due },
  overdue: { label: "Overdue", color: COLORS.overdue },
  suspended: { label: "Suspended", color: COLORS.suspended },
};
const CLIENT_TYPES = ["Web Dev", "Automation", "SaaS", "CRM", "Marketing/SEO", "Hosting/Support", "Other"];
const PAYMENT_METHODS = ["UPI", "Bank Transfer", "Cash", "Razorpay", "Cheque", "Other"];
const TYPE_COLORS = {
  "Web Dev": "#7C9CFF", "Automation": "#B98CFF", "SaaS": "#34D399",
  "CRM": "#F5B14C", "Marketing/SEO": "#F0654A", "Hosting/Support": "#4CC9F0", "Other": "#8B93A7",
};

/* STORAGE */
async function loadState() {
  try { const res = await window.storage.get("crm:state"); return res ? JSON.parse(res.value) : null; }
  catch { return null; }
}
async function saveState(state) {
  try { await window.storage.set("crm:state", JSON.stringify(state)); }
  catch (e) { console.error("save failed", e); }
}

const SEED = {
  clients: [
    { id: uid(), name: "Rohan Mehta", company: "Mehta Textiles", phone: "9820011223", email: "rohan@mehtatextiles.in", website: "https://mehtatextiles.in", plan: "Website Care", type: "Web Dev", amount: 3500, cycleDay: 5, startDate: "2026-02-05", status: "active", lastPaidDate: "2026-06-05", notes: "Prefers WhatsApp updates." },
    { id: uid(), name: "Priya Nair", company: "Nair Interiors", phone: "9987044556", email: "priya@nairinteriors.com", website: "https://nairinteriors.com", plan: "SEO + Ads", type: "Marketing/SEO", amount: 8000, cycleDay: 12, startDate: "2026-01-12", status: "due", lastPaidDate: "2026-05-12", notes: "" },
    { id: uid(), name: "Arjun Kapoor", company: "Kapoor Logistics", phone: "9004077889", email: "arjun@kapoorlog.in", website: "", plan: "CRM Hosting", type: "CRM", amount: 2000, cycleDay: 20, startDate: "2025-11-20", status: "overdue", lastPaidDate: "2026-04-20", notes: "Follow up pending." },
    { id: uid(), name: "Sneha Rao", company: "Rao Automations", phone: "9765511223", email: "sneha@raoautomation.in", website: "", plan: "WhatsApp Bot", type: "Automation", amount: 5000, cycleDay: 15, startDate: "2026-03-15", status: "active", lastPaidDate: "2026-06-15", notes: "" },
  ],
  invoices: [],
  payments: [],
  settings: { businessName: "Jay's Agency", groqKey: "", graceDays: GRACE_DAYS, ownerPhone: "" },
};

function nextDueInfo(client) {
  const d = new Date();
  let due = new Date(d.getFullYear(), d.getMonth(), client.cycleDay);
  if (due < d) due.setMonth(due.getMonth() + 1);
  const daysLeft = daysBetween(todayISO(), due.toISOString().slice(0, 10));
  return { dueDate: due.toISOString().slice(0, 10), daysLeft };
}

function computeStatus(client, graceDays) {
  const now = todayISO();
  const d = new Date();
  let due = new Date(d.getFullYear(), d.getMonth(), client.cycleDay);
  if (due > d) due.setMonth(due.getMonth() - 1);
  const dueISO = due.toISOString().slice(0, 10);
  const paidThisCycle = client.lastPaidDate && new Date(client.lastPaidDate) >= due;
  if (paidThisCycle) return "active";
  const overdueBy = daysBetween(dueISO, now);
  if (overdueBy < 0) return "active";
  if (overdueBy <= 2) return "due";
  if (overdueBy <= graceDays) return "overdue";
  return "suspended";
}

function waLink(phone, message) {
  let p = (phone || "").replace(/[^\d]/g, "");
  if (p.length === 10) p = "91" + p;
  return `https://wa.me/${p}?text=${encodeURIComponent(message)}`;
}

function reminderMessage(client, settings) {
  const biz = settings.businessName || "our agency";
  if (client.status === "suspended")
    return `Hi ${client.name}, your ${client.plan} service (${fmtINR(client.amount)}/month) has been paused due to non-payment. Please clear the pending amount to reactivate your service. - ${biz}`;
  if (client.status === "overdue")
    return `Hi ${client.name}, your payment of ${fmtINR(client.amount)} for ${client.plan} is overdue. Kindly clear it soon to avoid service suspension. - ${biz}`;
  return `Hi ${client.name}, this is a reminder that your monthly payment of ${fmtINR(client.amount)} for ${client.plan} is due. Please make the payment at your earliest convenience. - ${biz}`;
}

function invoiceNumber(invoice) {
  return "INV-" + invoice.id.toUpperCase();
}

export default function AgencyCRM() {
  const [loaded, setLoaded] = useState(false);
  const [clients, setClients] = useState([]);
  const [invoices, setInvoices] = useState([]);
  const [payments, setPayments] = useState([]);
  const [settings, setSettings] = useState(SEED.settings);
  const [tab, setTab] = useState("dashboard");
  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");
  const [sortBy, setSortBy] = useState({ field: "name", dir: 1 });
  const [modal, setModal] = useState(null);
  const [detailClient, setDetailClient] = useState(null);
  const [printInvoice, setPrintInvoice] = useState(null);
  const [paymentModal, setPaymentModal] = useState(null);
  const [toast, setToast] = useState(null);
  const [chat, setChat] = useState([{ role: "assistant", text: "Hi! Ask me about overdue clients, revenue, or say 'draft a reminder for <client>'." }]);
  const [chatInput, setChatInput] = useState("");
  const [chatBusy, setChatBusy] = useState(false);

  useEffect(() => {
    (async () => {
      const s = await loadState();
      if (s) {
        setClients(s.clients || []); setInvoices(s.invoices || []);
        setPayments(s.payments || []); setSettings(s.settings || SEED.settings);
      } else {
        setClients(SEED.clients); setInvoices(SEED.invoices);
        setPayments(SEED.payments); setSettings(SEED.settings);
      }
      setLoaded(true);
    })();
  }, []);

  useEffect(() => { if (loaded) saveState({ clients, invoices, payments, settings }); }, [clients, invoices, payments, settings, loaded]);

  useEffect(() => {
    if (!loaded) return;
    setClients((prev) => {
      let changed = false;
      const next = prev.map((c) => {
        const s = computeStatus(c, settings.graceDays);
        if (s !== c.status) { changed = true; return { ...c, status: s }; }
        return c;
      });
      return changed ? next : prev;
    });
  }, [loaded, settings.graceDays]);

  const showToast = (msg, kind = "ok") => { setToast({ msg, kind }); setTimeout(() => setToast(null), 2800); };

  const upsertClient = (data) => {
    setClients((prev) => {
      const exists = prev.some((c) => c.id === data.id);
      const updated = exists ? prev.map((c) => (c.id === data.id ? { ...c, ...data } : c)) : [...prev, { ...data, id: uid(), status: "active" }];
      return updated.map((c) => ({ ...c, status: computeStatus(c, settings.graceDays) }));
    });
    setModal(null);
    showToast(data.id ? "Client updated" : "Client added");
  };

  const deleteClient = (id) => { setClients((prev) => prev.filter((c) => c.id !== id)); showToast("Client removed", "warn"); };

  const toggleSuspend = (id) => {
    setClients((prev) => prev.map((c) => c.id === id ? { ...c, status: c.status === "suspended" ? "active" : "suspended", lastPaidDate: c.status === "suspended" ? todayISO() : c.lastPaidDate } : c));
    showToast("Status toggled");
  };

  const generateMonthlyInvoices = () => {
    const now = todayISO(); let count = 0; const newInv = [];
    clients.forEach((c) => {
      const already = invoices.some((i) => i.clientId === c.id && i.month === now.slice(0, 7));
      if (!already) {
        newInv.push({ id: uid(), clientId: c.id, clientName: c.name, amount: c.amount, month: now.slice(0, 7), issuedDate: now, dueDate: now, status: "unpaid" });
        count++;
      }
    });
    setInvoices((prev) => [...newInv, ...prev]);
    showToast(`${count} invoice(s) generated`);
  };

  const recordPayment = ({ clientId, clientName, amount, method, date, invoiceId }) => {
    const ts = date ? new Date(date).toISOString() : nowStamp();
    const paymentId = uid();
    setPayments((prev) => [{ id: paymentId, invoiceId: invoiceId || null, clientId, clientName, amount, date: ts, method }, ...prev]);
    if (invoiceId) {
      setInvoices((prev) => prev.map((i) => (i.id === invoiceId ? { ...i, status: "paid", paidDate: ts, paymentId } : i)));
    }
    setClients((prev) => prev.map((c) => {
      if (c.id !== clientId) return c;
      const updated = { ...c, lastPaidDate: ts.slice(0, 10) };
      return { ...updated, status: computeStatus(updated, settings.graceDays) };
    }));
    setPaymentModal(null);
    showToast(`Payment recorded for ${clientName} — status updated`);
  };

  const unmarkInvoicePaid = (inv) => {
    setPayments((prevPay) => {
      const remaining = prevPay.filter((p) => p.id !== inv.paymentId);
      const clientPayments = remaining.filter((p) => p.clientId === inv.clientId).sort((a, b) => new Date(b.date) - new Date(a.date));
      const newLastPaid = clientPayments[0]?.date?.slice(0, 10) || null;
      setClients((prevC) => prevC.map((c) => {
        if (c.id !== inv.clientId) return c;
        const updated = { ...c, lastPaidDate: newLastPaid };
        return { ...updated, status: computeStatus(updated, settings.graceDays) };
      }));
      return remaining;
    });
    setInvoices((prev) => prev.map((i) => (i.id === inv.id ? { ...i, status: "unpaid", paidDate: null, paymentId: null } : i)));
    showToast("Marked as unpaid — status updated", "warn");
  };

  const metrics = useMemo(() => {
    const mrr = clients.filter((c) => c.status !== "suspended").reduce((s, c) => s + c.amount, 0);
    const suspendedCount = clients.filter((c) => c.status === "suspended").length;
    const overdueCount = clients.filter((c) => c.status === "overdue" || c.status === "due").length;
    const totalCollected = payments.reduce((s, p) => s + p.amount, 0);
    const statusBreakdown = ["active", "due", "overdue", "suspended"].map((s) => ({ name: STATUS_META[s].label, value: clients.filter((c) => c.status === s).length, color: STATUS_META[s].color }));
    const trend = Array.from({ length: 6 }).map((_, i) => {
      const d = new Date(); d.setMonth(d.getMonth() - (5 - i));
      const label = d.toLocaleDateString("en-IN", { month: "short" });
      return { month: label, mrr: Math.round(mrr * (0.7 + i * 0.06)) };
    });
    return { mrr, suspendedCount, overdueCount, totalCollected, statusBreakdown, trend };
  }, [clients, payments]);

  const visibleClients = useMemo(() => {
    let list = clients.filter((c) =>
      (c.name.toLowerCase().includes(search.toLowerCase()) || c.company.toLowerCase().includes(search.toLowerCase())) &&
      (typeFilter === "All" || c.type === typeFilter)
    );
    list.sort((a, b) => {
      let va = a[sortBy.field], vb = b[sortBy.field];
      if (typeof va === "string") { va = va.toLowerCase(); vb = (vb || "").toLowerCase(); }
      if (va < vb) return -1 * sortBy.dir;
      if (va > vb) return 1 * sortBy.dir;
      return 0;
    });
    return list;
  }, [clients, search, typeFilter, sortBy]);

  const askAI = async () => {
    if (!chatInput.trim()) return;
    if (!settings.groqKey) { showToast("Add your Groq API key in Settings first", "warn"); setTab("settings"); return; }
    const userMsg = chatInput.trim();
    setChat((prev) => [...prev, { role: "user", text: userMsg }]);
    setChatInput(""); setChatBusy(true);
    try {
      const context = {
        totalClients: clients.length, mrr: metrics.mrr,
        overdue: clients.filter((c) => c.status === "overdue" || c.status === "due").map((c) => ({ name: c.name, amount: c.amount, status: c.status })),
        suspended: clients.filter((c) => c.status === "suspended").map((c) => c.name),
      };
      const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", Authorization: `Bearer ${settings.groqKey}` },
        body: JSON.stringify({
          model: "llama-3.3-70b-versatile",
          messages: [
            { role: "system", content: "You are a concise CRM assistant for a solo freelance agency owner in India. Use the provided JSON context to answer briefly. If asked to draft a reminder, write a short WhatsApp-style message." },
            { role: "system", content: `CRM context: ${JSON.stringify(context)}` },
            { role: "user", content: userMsg },
          ],
          max_tokens: 500,
        }),
      });
      const data = await res.json();
      const reply = data?.choices?.[0]?.message?.content || data?.error?.message || "No response — check your Groq API key.";
      setChat((prev) => [...prev, { role: "assistant", text: reply }]);
    } catch (e) {
      setChat((prev) => [...prev, { role: "assistant", text: "Request failed. Check your API key or network." }]);
    } finally { setChatBusy(false); }
  };

  if (!loaded) {
    return <div style={{ background: COLORS.bg, height: 500, display: "flex", alignItems: "center", justifyContent: "center", color: COLORS.sub, fontFamily: "Inter" }}><style>{FONT_IMPORT}</style>Loading CRM…</div>;
  }

  return (
    <div style={{ fontFamily: "'Inter', sans-serif", background: COLORS.bg, color: COLORS.text, minHeight: 640, borderRadius: 14, overflow: "hidden", border: `1px solid ${COLORS.border}` }}>
      <style>{FONT_IMPORT}{`
        .crm-scroll::-webkit-scrollbar{width:6px;height:6px}
        .crm-scroll::-webkit-scrollbar-thumb{background:${COLORS.border};border-radius:3px}
        .crm-btn{cursor:pointer;transition:all .15s ease;}
        .crm-btn:hover{transform:translateY(-1px);filter:brightness(1.1)}
        .crm-btn:active{transform:translateY(0);}
        .crm-row:hover{background:${COLORS.panel2};cursor:pointer;}
        input,select,textarea{outline:none;}
        input::placeholder,textarea::placeholder{color:${COLORS.sub}}
        .crm-layout{display:flex;min-height:640px;}
        .crm-sidebar{width:210px;background:${COLORS.panel};border-right:1px solid ${COLORS.border};padding:20px 12px;display:flex;flex-direction:column;gap:4px;}
        .crm-main{flex:1;padding:24px;overflow-y:auto;max-height:760px;}
        .crm-cards4{display:grid;grid-template-columns:repeat(4,1fr);gap:14px;margin-bottom:22px;}
        .crm-charts2{display:grid;grid-template-columns:1.6fr 1fr;gap:14px;margin-bottom:22px;}
        .crm-table-head-c{display:grid;grid-template-columns:1.5fr 1fr 0.8fr 0.9fr 0.8fr 1fr 1.1fr;padding:10px 16px;font-size:11px;color:${COLORS.sub};border-bottom:1px solid ${COLORS.border};}
        .crm-table-row-c{display:grid;grid-template-columns:1.5fr 1fr 0.8fr 0.9fr 0.8fr 1fr 1.1fr;padding:12px 16px;font-size:13px;align-items:center;border-bottom:1px solid ${COLORS.border};}
        .crm-table-head-i{display:grid;grid-template-columns:1.4fr 1fr 1fr 0.9fr 1.3fr;padding:10px 16px;font-size:11px;color:${COLORS.sub};border-bottom:1px solid ${COLORS.border};}
        .crm-table-row-i{display:grid;grid-template-columns:1.4fr 1fr 1fr 0.9fr 1.3fr;padding:12px 16px;font-size:13px;align-items:center;border-bottom:1px solid ${COLORS.border};}
        .crm-table-head-p{display:grid;grid-template-columns:1.4fr 1fr 1.3fr 1fr;padding:10px 16px;font-size:11px;color:${COLORS.sub};border-bottom:1px solid ${COLORS.border};}
        .crm-table-row-p{display:grid;grid-template-columns:1.4fr 1fr 1.3fr 1fr;padding:12px 16px;font-size:13px;border-bottom:1px solid ${COLORS.border};}
        @media (max-width: 820px) {
          .crm-layout{flex-direction:column;}
          .crm-sidebar{width:100%;flex-direction:row;overflow-x:auto;padding:10px;gap:6px;border-right:none;border-bottom:1px solid ${COLORS.border};}
          .crm-sidebar .crm-brand{display:none;}
          .crm-sidebar .crm-navitem span{display:none;}
          .crm-sidebar .crm-footnote{display:none;}
          .crm-main{padding:14px;max-height:none;}
          .crm-cards4{grid-template-columns:repeat(2,1fr);}
          .crm-charts2{grid-template-columns:1fr;}
          .crm-table-head-c,.crm-table-head-i,.crm-table-head-p{display:none;}
          .crm-table-row-c,.crm-table-row-i,.crm-table-row-p{grid-template-columns:1fr;gap:4px;padding:12px;border-radius:10px;margin-bottom:8px;background:${COLORS.panel2};border:1px solid ${COLORS.border};}
        }
        @media print {
          body *{visibility:hidden;}
          .invoice-print-area, .invoice-print-area *{visibility:visible;}
          .invoice-print-area{position:absolute;top:0;left:0;width:100%;background:#fff;}
          .no-print{display:none !important;}
        }
      `}</style>

      <div className="crm-layout">
        <div className="crm-sidebar">
          <div className="crm-brand" style={{ padding: "0 8px 20px 8px" }}>
            <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 18, letterSpacing: -0.3 }}>
              {settings.businessName || "Agency"} <span style={{ color: COLORS.accent }}>CRM</span>
            </div>
            <div style={{ fontSize: 11, color: COLORS.sub, marginTop: 2, fontFamily: "'JetBrains Mono', monospace" }}>
              {clients.length} clients · {fmtINR(metrics.mrr)} MRR
            </div>
          </div>
          {[
            { id: "dashboard", label: "Dashboard", icon: LayoutDashboard },
            { id: "clients", label: "Clients", icon: Users },
            { id: "invoices", label: "Invoices", icon: FileText },
            { id: "payments", label: "Payments", icon: IndianRupee },
            { id: "ai", label: "AI Assistant", icon: Bot },
            { id: "settings", label: "Settings", icon: Settings },
          ].map((item) => {
            const Icon = item.icon; const activeTab = tab === item.id;
            return (
              <div key={item.id} onClick={() => setTab(item.id)} className="crm-btn crm-navitem"
                style={{ display: "flex", alignItems: "center", gap: 10, padding: "9px 12px", borderRadius: 8, fontSize: 13.5, fontWeight: 500,
                  background: activeTab ? COLORS.panel2 : "transparent", color: activeTab ? COLORS.text : COLORS.sub,
                  borderLeft: activeTab ? `2px solid ${COLORS.accent}` : "2px solid transparent", whiteSpace: "nowrap" }}>
                <Icon size={16} /> <span>{item.label}</span>
              </div>
            );
          })}
          <div className="crm-footnote" style={{ marginTop: "auto", padding: "12px 8px 0 8px", fontSize: 10.5, color: COLORS.sub, borderTop: `1px solid ${COLORS.border}` }}>
            Auto-suspend after {settings.graceDays} days overdue
          </div>
        </div>

        <div className="crm-main crm-scroll">
          {tab === "dashboard" && <Dashboard metrics={metrics} clients={clients} onGoClients={() => setTab("clients")} onOpenClient={setDetailClient} settings={settings} />}
          {tab === "clients" && (
            <ClientsTab clients={visibleClients} search={search} setSearch={setSearch}
              typeFilter={typeFilter} setTypeFilter={setTypeFilter} sortBy={sortBy} setSortBy={setSortBy}
              onAdd={() => setModal({ type: "client", data: null })}
              onEdit={(c) => setModal({ type: "client", data: c })}
              onDelete={deleteClient} onToggleSuspend={toggleSuspend}
              onOpenDetail={setDetailClient} settings={settings} />
          )}
          {tab === "invoices" && <InvoicesTab invoices={invoices} clients={clients} settings={settings} onGenerate={generateMonthlyInvoices} onOpenPayment={setPaymentModal} onUnmarkPaid={unmarkInvoicePaid} onOpenPrint={setPrintInvoice} />}
          {tab === "payments" && <PaymentsTab payments={payments} clients={clients} onOpenPayment={setPaymentModal} />}
          {tab === "ai" && <AITab chat={chat} chatInput={chatInput} setChatInput={setChatInput} askAI={askAI} chatBusy={chatBusy} hasKey={!!settings.groqKey} />}
          {tab === "settings" && <SettingsTab settings={settings} setSettings={setSettings} showToast={showToast} />}
        </div>
      </div>

      {modal?.type === "client" && <ClientModal data={modal.data} onClose={() => setModal(null)} onSave={upsertClient} />}
      {detailClient && (
        <ClientDetailModal client={clients.find((c) => c.id === detailClient.id) || detailClient} payments={payments.filter((p) => p.clientId === detailClient.id)}
          invoices={invoices.filter((i) => i.clientId === detailClient.id)} settings={settings}
          onClose={() => setDetailClient(null)} onEdit={(c) => { setDetailClient(null); setModal({ type: "client", data: c }); }} onOpenPrint={setPrintInvoice} />
      )}
      {printInvoice && <InvoicePrintModal invoice={printInvoice.invoice} client={printInvoice.client} settings={settings} onClose={() => setPrintInvoice(null)} />}
      {paymentModal && (
        <RecordPaymentModal
          preset={paymentModal}
          clients={clients}
          onClose={() => setPaymentModal(null)}
          onSave={recordPayment}
        />
      )}

      {toast && (
        <div style={{ position: "fixed", bottom: 20, right: 20, left: 20, maxWidth: 320, marginLeft: "auto", background: toast.kind === "warn" ? COLORS.overdue : COLORS.active,
          color: "#0B0E14", padding: "10px 16px", borderRadius: 8, fontSize: 13, fontWeight: 600, boxShadow: "0 8px 24px rgba(0,0,0,0.4)", zIndex: 999 }}>
          {toast.msg}
        </div>
      )}
    </div>
  );
}

function Dashboard({ metrics, clients, onGoClients, onOpenClient, settings }) {
  const upcoming = clients
    .map((c) => ({ ...c, ...nextDueInfo(c) }))
    .filter((c) => c.daysLeft <= 7 && c.status !== "suspended")
    .sort((a, b) => a.daysLeft - b.daysLeft);
  const notifyMessage = upcoming.length
    ? `Renewal reminders:\n` + upcoming.map((c) => `${c.name} — ${fmtINR(c.amount)} due ${fmtDate(c.dueDate)} (${c.daysLeft}d)`).join("\n")
    : "";
  const cards = [
    { label: "Monthly Recurring Revenue", value: fmtINR(metrics.mrr), icon: TrendingUp, color: COLORS.active },
    { label: "Total Collected", value: fmtINR(metrics.totalCollected), icon: IndianRupee, color: COLORS.accent },
    { label: "Due / Overdue Clients", value: metrics.overdueCount, icon: Clock, color: COLORS.due },
    { label: "Suspended", value: metrics.suspendedCount, icon: PauseCircle, color: COLORS.suspended },
  ];
  return (
    <div>
      <SectionTitle title="Dashboard" sub="Live overview of your agency" />
      <div className="crm-cards4">
        {cards.map((c) => { const Icon = c.icon; return (
          <div key={c.label} style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: 12, padding: 16 }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: 11.5, color: COLORS.sub }}>{c.label}</span><Icon size={15} color={c.color} />
            </div>
            <div style={{ fontFamily: "'JetBrains Mono', monospace", fontSize: 22, fontWeight: 600, marginTop: 8 }}>{c.value}</div>
          </div>
        );})}
      </div>
      <div className="crm-charts2">
        <div style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: 12, padding: 18 }}>
          <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 12 }}>Revenue Trend</div>
          <ResponsiveContainer width="100%" height={190}>
            <LineChart data={metrics.trend}>
              <CartesianGrid stroke={COLORS.border} strokeDasharray="3 3" />
              <XAxis dataKey="month" stroke={COLORS.sub} fontSize={11} />
              <YAxis stroke={COLORS.sub} fontSize={11} />
              <RTooltip contentStyle={{ background: COLORS.panel2, border: `1px solid ${COLORS.border}`, borderRadius: 8, fontSize: 12 }} />
              <Line type="monotone" dataKey="mrr" stroke={COLORS.accent} strokeWidth={2.5} dot={{ r: 3 }} />
            </LineChart>
          </ResponsiveContainer>
        </div>
        <div style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: 12, padding: 18 }}>
          <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 12 }}>Client Status</div>
          <ResponsiveContainer width="100%" height={190}>
            <PieChart>
              <Pie data={metrics.statusBreakdown} dataKey="value" nameKey="name" innerRadius={45} outerRadius={70} paddingAngle={3}>
                {metrics.statusBreakdown.map((s, i) => <Cell key={i} fill={s.color} />)}
              </Pie>
              <RTooltip contentStyle={{ background: COLORS.panel2, border: `1px solid ${COLORS.border}`, borderRadius: 8, fontSize: 12 }} />
            </PieChart>
          </ResponsiveContainer>
        </div>
      </div>
      <div style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: 12, padding: 18, marginBottom: 22 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10, flexWrap: "wrap", gap: 8 }}>
          <div style={{ fontSize: 13, fontWeight: 600 }}>Upcoming Renewals (next 7 days)</div>
          {upcoming.length > 0 && settings.ownerPhone && (
            <a href={waLink(settings.ownerPhone, notifyMessage)} target="_blank" rel="noreferrer" className="crm-btn" style={{ background: "#25D366", color: "#fff", borderRadius: 6, padding: "5px 12px", fontSize: 11.5, fontWeight: 600, display: "flex", alignItems: "center", gap: 5, textDecoration: "none" }}>
              <MessageCircle size={12} /> Notify me on WhatsApp
            </a>
          )}
          {upcoming.length > 0 && !settings.ownerPhone && (
            <span style={{ fontSize: 11, color: COLORS.sub }}>Add your WhatsApp number in Settings to enable self-reminders</span>
          )}
        </div>
        {upcoming.length === 0 && <div style={{ color: COLORS.sub, fontSize: 13 }}>No renewals due in the next 7 days.</div>}
        {upcoming.map((c) => (
          <div key={c.id} className="crm-row" onClick={() => onOpenClient(c)} style={{ display: "flex", justifyContent: "space-between", padding: "8px 6px", borderRadius: 6, fontSize: 13 }}>
            <span>{c.name} <span style={{ color: COLORS.sub }}>· {fmtINR(c.amount)}</span></span>
            <span style={{ color: c.daysLeft <= 1 ? COLORS.overdue : COLORS.due, fontSize: 12, fontWeight: 600 }}>{c.daysLeft === 0 ? "Due today" : `${c.daysLeft}d left`}</span>
          </div>
        ))}
      </div>

      <div style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: 12, padding: 18 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 10 }}>
          <div style={{ fontSize: 13, fontWeight: 600 }}>Needs Attention</div>
          <div className="crm-btn" onClick={onGoClients} style={{ fontSize: 12, color: COLORS.accent, display: "flex", alignItems: "center", gap: 2 }}>View all <ChevronRight size={14} /></div>
        </div>
        {clients.filter((c) => c.status !== "active").length === 0 && <div style={{ color: COLORS.sub, fontSize: 13 }}>All clients are active. Nothing pending 🎉</div>}
        {clients.filter((c) => c.status !== "active").map((c) => (
          <div key={c.id} className="crm-row" onClick={() => onOpenClient(c)} style={{ display: "flex", justifyContent: "space-between", padding: "8px 6px", borderRadius: 6, fontSize: 13 }}>
            <span>{c.name} <span style={{ color: COLORS.sub }}>· {c.company}</span></span>
            <StatusPill status={c.status} />
          </div>
        ))}
      </div>
    </div>
  );
}

function SortHeader({ field, label, sortBy, setSortBy }) {
  const active = sortBy.field === field;
  return (
    <span className="crm-btn" onClick={() => setSortBy({ field, dir: active ? -sortBy.dir : 1 })} style={{ display: "flex", alignItems: "center", gap: 3, color: active ? COLORS.accent : COLORS.sub }}>
      {label} <ArrowUpDown size={11} />
    </span>
  );
}

function ClientsTab({ clients, search, setSearch, typeFilter, setTypeFilter, sortBy, setSortBy, onAdd, onEdit, onDelete, onToggleSuspend, onOpenDetail, settings }) {
  return (
    <div>
      <SectionTitle title="Clients" sub="Manage subscriptions & service status" />
      <div style={{ display: "flex", gap: 10, marginBottom: 16, flexWrap: "wrap" }}>
        <div style={{ flex: 1, minWidth: 160, display: "flex", alignItems: "center", gap: 8, background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: 8, padding: "8px 12px" }}>
          <Search size={14} color={COLORS.sub} />
          <input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search clients..." style={{ background: "transparent", border: "none", color: COLORS.text, fontSize: 13, width: "100%" }} />
        </div>
        <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value)} style={{ ...inputStyle, width: "auto", background: COLORS.panel }}>
          <option value="All">All Types</option>
          {CLIENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
        </select>
        <button onClick={onAdd} className="crm-btn" style={{ background: COLORS.accent, color: "#0B0E14", border: "none", borderRadius: 8, padding: "0 16px", fontWeight: 600, fontSize: 13, display: "flex", alignItems: "center", gap: 6 }}>
          <Plus size={15} /> Add Client
        </button>
      </div>

      <div style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: 12, overflow: "hidden" }}>
        <div className="crm-table-head-c">
          <SortHeader field="name" label="CLIENT" sortBy={sortBy} setSortBy={setSortBy} />
          <SortHeader field="type" label="TYPE" sortBy={sortBy} setSortBy={setSortBy} />
          <SortHeader field="amount" label="AMOUNT" sortBy={sortBy} setSortBy={setSortBy} />
          <SortHeader field="cycleDay" label="CYCLE DAY" sortBy={sortBy} setSortBy={setSortBy} />
          <SortHeader field="status" label="STATUS" sortBy={sortBy} setSortBy={setSortBy} />
          <span>REMIND</span><span>ACTIONS</span>
        </div>
        {clients.map((c) => (
          <div key={c.id} className="crm-row crm-table-row-c" onClick={() => onOpenDetail(c)}>
            <div>
              <div style={{ fontWeight: 500 }}>{c.name}</div>
              <div style={{ color: COLORS.sub, fontSize: 11.5 }}>{c.company}</div>
            </div>
            <span><TypeBadge type={c.type} /></span>
            <span style={{ fontFamily: "'JetBrains Mono', monospace" }}>{fmtINR(c.amount)}</span>
            <span style={{ color: COLORS.sub }}>{c.cycleDay} of month</span>
            <StatusPill status={c.status} />
            <a href={waLink(c.phone, reminderMessage(c, settings))} target="_blank" rel="noreferrer" onClick={(e) => e.stopPropagation()}
              className="crm-btn" style={{ display: "inline-flex", alignItems: "center", gap: 4, color: "#25D366", fontSize: 12, fontWeight: 600 }}>
              <MessageCircle size={14} /> Send
            </a>
            <div style={{ display: "flex", gap: 8 }} onClick={(e) => e.stopPropagation()}>
              <Edit3 size={14} className="crm-btn" color={COLORS.sub} onClick={() => onEdit(c)} />
              {c.status === "suspended" ? <PlayCircle size={14} className="crm-btn" color={COLORS.active} onClick={() => onToggleSuspend(c.id)} /> : <PauseCircle size={14} className="crm-btn" color={COLORS.due} onClick={() => onToggleSuspend(c.id)} />}
              <Trash2 size={14} className="crm-btn" color={COLORS.overdue} onClick={() => onDelete(c.id)} />
            </div>
          </div>
        ))}
        {clients.length === 0 && <div style={{ padding: 30, textAlign: "center", color: COLORS.sub, fontSize: 13 }}>No clients found.</div>}
      </div>
    </div>
  );
}

function InvoicesTab({ invoices, clients, settings, onGenerate, onOpenPayment, onUnmarkPaid, onOpenPrint }) {
  return (
    <div>
      <SectionTitle title="Invoices" sub="Generate, download PDF & share via WhatsApp" />
      <button onClick={onGenerate} className="crm-btn" style={{ background: COLORS.accent2, color: "#0B0E14", border: "none", borderRadius: 8, padding: "9px 16px", fontWeight: 600, fontSize: 13, marginBottom: 16, display: "flex", alignItems: "center", gap: 6 }}>
        <Zap size={15} /> Generate This Month's Invoices
      </button>
      <div style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: 12, overflow: "hidden" }}>
        <div className="crm-table-head-i"><span>CLIENT</span><span>MONTH</span><span>AMOUNT</span><span>STATUS</span><span>ACTIONS</span></div>
        {invoices.map((inv) => {
          const client = clients.find((c) => c.id === inv.clientId);
          return (
            <div key={inv.id} className="crm-table-row-i">
              <span>{inv.clientName}</span>
              <span style={{ color: COLORS.sub }}>{inv.month}</span>
              <span style={{ fontFamily: "'JetBrains Mono', monospace" }}>{fmtINR(inv.amount)}</span>
              <InvoiceStatusPill status={inv.status} />
              <div style={{ display: "flex", gap: 8, alignItems: "center", flexWrap: "wrap" }}>
                {inv.status === "unpaid" && client && (
                  <button onClick={() => onOpenPayment({ invoiceId: inv.id, clientId: client.id, clientName: client.name, amount: inv.amount })} className="crm-btn" style={{ background: "transparent", border: `1px solid ${COLORS.active}`, color: COLORS.active, borderRadius: 6, padding: "5px 10px", fontSize: 12 }}>Record Payment</button>
                )}
                {client && (
                  <>
                    <span className="crm-btn" onClick={() => onOpenPrint({ invoice: inv, client })} title="Download / Print PDF" style={{ color: COLORS.accent, display: "flex", alignItems: "center", gap: 3, fontSize: 12 }}>
                      <Download size={13} /> PDF
                    </span>
                    <a href={waLink(client.phone, `Hi ${client.name}, here's your invoice for ${inv.month}: ${fmtINR(inv.amount)} for ${client.plan}. Status: ${inv.status}. - ${settings.businessName}`)} target="_blank" rel="noreferrer"
                      className="crm-btn" style={{ color: "#25D366", display: "flex", alignItems: "center", gap: 3, fontSize: 12 }}>
                      <MessageCircle size={13} /> Send
                    </a>
                  </>
                )}
                {inv.status === "paid" && (
                  <>
                    <span style={{ color: COLORS.sub, fontSize: 11.5 }}>✓ {fmtDateTime(inv.paidDate)}</span>
                    <button onClick={() => onUnmarkPaid(inv)} className="crm-btn" style={{ background: "transparent", border: `1px solid ${COLORS.overdue}`, color: COLORS.overdue, borderRadius: 6, padding: "5px 10px", fontSize: 12 }}>Undo</button>
                  </>
                )}
              </div>
            </div>
          );
        })}
        {invoices.length === 0 && <div style={{ padding: 30, textAlign: "center", color: COLORS.sub, fontSize: 13 }}>No invoices yet. Click generate above.</div>}
      </div>
      <div style={{ marginTop: 10, fontSize: 11.5, color: COLORS.sub }}>
        Note: WhatsApp link sends a text message only — attach the downloaded PDF manually in the chat (WhatsApp's free web link can't auto-attach files).
      </div>
    </div>
  );
}

function PaymentsTab({ payments, clients, onOpenPayment }) {
  const [monthFilter, setMonthFilter] = useState("All");
  const [methodFilter, setMethodFilter] = useState("All");
  const months = useMemo(() => {
    const set = new Set(payments.map((p) => p.date.slice(0, 7)));
    return ["All", ...Array.from(set).sort().reverse()];
  }, [payments]);
  const filtered = payments.filter((p) =>
    (monthFilter === "All" || p.date.slice(0, 7) === monthFilter) &&
    (methodFilter === "All" || p.method === methodFilter)
  );
  const totalForMonth = filtered.reduce((s, p) => s + p.amount, 0);
  return (
    <div>
      <SectionTitle title="Payments" sub="Full payment history with date, time & method" />
      <div style={{ display: "flex", gap: 10, alignItems: "center", marginBottom: 14, flexWrap: "wrap" }}>
        <select value={monthFilter} onChange={(e) => setMonthFilter(e.target.value)} style={{ ...inputStyle, width: "auto", background: COLORS.panel }}>
          {months.map((m) => <option key={m} value={m}>{m === "All" ? "All Months" : m}</option>)}
        </select>
        <select value={methodFilter} onChange={(e) => setMethodFilter(e.target.value)} style={{ ...inputStyle, width: "auto", background: COLORS.panel }}>
          <option value="All">All Methods</option>
          {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
        </select>
        <span style={{ fontSize: 13, color: COLORS.sub }}>Total: <b style={{ color: COLORS.active, fontFamily: "'JetBrains Mono', monospace" }}>{fmtINR(totalForMonth)}</b> · {filtered.length} payment(s)</span>
        <button onClick={() => onOpenPayment({})} className="crm-btn" style={{ marginLeft: "auto", background: COLORS.accent, color: "#0B0E14", border: "none", borderRadius: 8, padding: "8px 14px", fontWeight: 600, fontSize: 12.5, display: "flex", alignItems: "center", gap: 6 }}>
          <Plus size={14} /> Record Payment
        </button>
      </div>
      <div style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: 12, overflow: "hidden" }}>
        <div className="crm-table-head-p"><span>CLIENT</span><span>AMOUNT</span><span>DATE & TIME</span><span>METHOD</span></div>
        {filtered.map((p) => (
          <div key={p.id} className="crm-table-row-p">
            <span>{p.clientName}</span>
            <span style={{ fontFamily: "'JetBrains Mono', monospace", color: COLORS.active }}>{fmtINR(p.amount)}</span>
            <span style={{ color: COLORS.sub, fontFamily: "'JetBrains Mono', monospace", fontSize: 12 }}>{fmtDateTime(p.date)}</span>
            <span><MethodBadge method={p.method} /></span>
          </div>
        ))}
        {filtered.length === 0 && <div style={{ padding: 30, textAlign: "center", color: COLORS.sub, fontSize: 13 }}>No payments recorded yet.</div>}
      </div>
    </div>
  );
}

function RecordPaymentModal({ preset, clients, onClose, onSave }) {
  const initialClient = preset.clientId ? clients.find((c) => c.id === preset.clientId) : null;
  const [clientId, setClientId] = useState(preset.clientId || "");
  const [amount, setAmount] = useState(preset.amount || initialClient?.amount || "");
  const [method, setMethod] = useState("UPI");
  const toLocalInput = (d) => { const dt = d ? new Date(d) : new Date(); dt.setMinutes(dt.getMinutes() - dt.getTimezoneOffset()); return dt.toISOString().slice(0, 16); };
  const [dateVal, setDateVal] = useState(toLocalInput());
  const selected = clients.find((c) => c.id === clientId);
  const canSave = clientId && amount && dateVal;
  const save = () => {
    if (!canSave) return;
    onSave({ clientId, clientName: selected?.name || "", amount: Number(amount), method, date: dateVal, invoiceId: preset.invoiceId || null });
  };
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: 12 }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: 14, padding: 22, width: 380, maxWidth: "100%" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 600, fontSize: 16 }}>Record Payment</div>
          <X size={18} className="crm-btn" onClick={onClose} />
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <Field label="Client">
            <select style={inputStyle} value={clientId} disabled={!!preset.clientId} onChange={(e) => { setClientId(e.target.value); const c = clients.find((x) => x.id === e.target.value); if (c) setAmount(c.amount); }}>
              <option value="">Select client...</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.name} — {c.company}</option>)}
            </select>
          </Field>
          <Field label="Amount (₹)"><input type="number" style={inputStyle} value={amount} onChange={(e) => setAmount(e.target.value)} /></Field>
          <Field label="Payment Method">
            <select style={inputStyle} value={method} onChange={(e) => setMethod(e.target.value)}>
              {PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}
            </select>
          </Field>
          <Field label="Date & Time"><input type="datetime-local" style={inputStyle} value={dateVal} onChange={(e) => setDateVal(e.target.value)} /></Field>
          <button disabled={!canSave} onClick={save} className="crm-btn" style={{ background: canSave ? COLORS.active : COLORS.border, color: canSave ? "#0B0E14" : COLORS.sub, border: "none", borderRadius: 8, padding: "11px 0", fontWeight: 600, fontSize: 13, marginTop: 4 }}>
            <Check size={14} style={{ verticalAlign: -2, marginRight: 6 }} /> Confirm Payment
          </button>
        </div>
      </div>
    </div>
  );
}

function MethodBadge({ method }) {
  const map = { UPI: "#7C9CFF", "Bank Transfer": "#4CC9F0", Cash: "#34D399", Razorpay: "#B98CFF", Cheque: "#F5B14C", Other: "#8B93A7" };
  const color = map[method] || COLORS.sub;
  return <span style={{ fontSize: 11, fontWeight: 600, color, background: `${color}1A`, padding: "3px 8px", borderRadius: 6 }}>{method}</span>;
}

function InvoiceStatusPill({ status }) {
  const paid = status === "paid";
  const color = paid ? COLORS.active : COLORS.due;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11.5, fontWeight: 600, color, background: `${color}1A`, padding: "3px 9px", borderRadius: 20, width: "fit-content", textTransform: "capitalize" }}>
      <span style={{ width: 6, height: 6, borderRadius: 6, background: color }} />{status}
    </span>
  );
}



function AITab({ chat, chatInput, setChatInput, askAI, chatBusy, hasKey }) {
  return (
    <div>
      <SectionTitle title="AI Assistant" sub="Powered by Groq — ask about clients, dues, or draft messages" />
      {!hasKey && (
        <div style={{ background: "rgba(245,177,76,0.1)", border: `1px solid ${COLORS.due}`, borderRadius: 8, padding: "10px 14px", fontSize: 12.5, color: COLORS.due, marginBottom: 14, display: "flex", gap: 8, alignItems: "center" }}>
          <AlertTriangle size={14} /> Add your free Groq API key in Settings to activate the assistant.
        </div>
      )}
      <div style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: 12, height: 420, display: "flex", flexDirection: "column" }}>
        <div className="crm-scroll" style={{ flex: 1, overflowY: "auto", padding: 16, display: "flex", flexDirection: "column", gap: 10 }}>
          {chat.map((m, i) => (
            <div key={i} style={{ alignSelf: m.role === "user" ? "flex-end" : "flex-start", maxWidth: "78%", background: m.role === "user" ? COLORS.accent : COLORS.panel2, color: m.role === "user" ? "#0B0E14" : COLORS.text, padding: "9px 13px", borderRadius: 10, fontSize: 13, lineHeight: 1.5, whiteSpace: "pre-wrap" }}>{m.text}</div>
          ))}
          {chatBusy && <div style={{ color: COLORS.sub, fontSize: 12, display: "flex", alignItems: "center", gap: 6 }}><Sparkles size={13} /> thinking...</div>}
        </div>
        <div style={{ display: "flex", gap: 8, padding: 12, borderTop: `1px solid ${COLORS.border}` }}>
          <input value={chatInput} onChange={(e) => setChatInput(e.target.value)} onKeyDown={(e) => e.key === "Enter" && askAI()} placeholder="e.g. draft a payment reminder for overdue clients" style={{ flex: 1, background: COLORS.panel2, border: `1px solid ${COLORS.border}`, borderRadius: 8, padding: "9px 12px", color: COLORS.text, fontSize: 13 }} />
          <button onClick={askAI} className="crm-btn" style={{ background: COLORS.accent, border: "none", borderRadius: 8, padding: "0 14px", display: "flex", alignItems: "center" }}><Send size={15} color="#0B0E14" /></button>
        </div>
      </div>
    </div>
  );
}

function SettingsTab({ settings, setSettings, showToast }) {
  const [local, setLocal] = useState(settings);
  const save = () => { setSettings(local); showToast("Settings saved"); };
  return (
    <div>
      <SectionTitle title="Settings" sub="Business info & automation rules" />
      <div style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: 12, padding: 20, maxWidth: 460, display: "flex", flexDirection: "column", gap: 14 }}>
        <Field label="Business Name"><input value={local.businessName} onChange={(e) => setLocal({ ...local, businessName: e.target.value })} style={inputStyle} /></Field>
        <Field label="Your WhatsApp Number" hint="Used for 'Notify me' renewal reminders — 10-digit number."><input value={local.ownerPhone} onChange={(e) => setLocal({ ...local, ownerPhone: e.target.value })} placeholder="9876543210" style={inputStyle} /></Field>
        <Field label="Groq API Key" hint="Free at console.groq.com — stored only in your CRM data."><input type="password" value={local.groqKey} onChange={(e) => setLocal({ ...local, groqKey: e.target.value })} placeholder="gsk_..." style={inputStyle} /></Field>
        <Field label="Grace Days Before Suspension" hint="Days after due date before service auto-suspends."><input type="number" min={0} value={local.graceDays} onChange={(e) => setLocal({ ...local, graceDays: Number(e.target.value) })} style={inputStyle} /></Field>
        <button onClick={save} className="crm-btn" style={{ background: COLORS.active, color: "#0B0E14", border: "none", borderRadius: 8, padding: "10px 0", fontWeight: 600, fontSize: 13 }}>Save Settings</button>
      </div>
    </div>
  );
}

function ClientModal({ data, onClose, onSave }) {
  const [f, setF] = useState(data || { name: "", company: "", phone: "", email: "", website: "", plan: "", type: "Web Dev", amount: "", cycleDay: 1, startDate: todayISO(), notes: "" });
  const canSave = f.name && f.amount && f.cycleDay;
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: 12 }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: 14, padding: 22, width: 420, maxWidth: "100%", maxHeight: "85vh", overflowY: "auto" }} className="crm-scroll">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 600, fontSize: 16 }}>{data ? "Edit Client" : "Add Client"}</div>
          <X size={18} className="crm-btn" onClick={onClose} />
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          <Field label="Name"><input style={inputStyle} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} /></Field>
          <Field label="Company"><input style={inputStyle} value={f.company} onChange={(e) => setF({ ...f, company: e.target.value })} /></Field>
          <div style={{ display: "flex", gap: 10 }}>
            <Field label="Phone (10-digit)"><input style={inputStyle} value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} /></Field>
            <Field label="Email"><input style={inputStyle} value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} /></Field>
          </div>
          <Field label="Website" hint="Client's website URL (optional)"><input style={inputStyle} placeholder="https://..." value={f.website} onChange={(e) => setF({ ...f, website: e.target.value })} /></Field>
          <Field label="Client Type">
            <select style={inputStyle} value={f.type} onChange={(e) => setF({ ...f, type: e.target.value })}>
              {CLIENT_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
            </select>
          </Field>
          <Field label="Plan / Service"><input style={inputStyle} value={f.plan} onChange={(e) => setF({ ...f, plan: e.target.value })} /></Field>
          <div style={{ display: "flex", gap: 10 }}>
            <Field label="Monthly Amount (₹)"><input type="number" style={inputStyle} value={f.amount} onChange={(e) => setF({ ...f, amount: Number(e.target.value) })} /></Field>
            <Field label="Billing Day"><input type="number" min={1} max={28} style={inputStyle} value={f.cycleDay} onChange={(e) => setF({ ...f, cycleDay: Number(e.target.value) })} /></Field>
          </div>
          <Field label="Start Date"><input type="date" style={inputStyle} value={f.startDate} onChange={(e) => setF({ ...f, startDate: e.target.value })} /></Field>
          <Field label="Notes"><textarea style={{ ...inputStyle, minHeight: 60 }} value={f.notes} onChange={(e) => setF({ ...f, notes: e.target.value })} /></Field>
          <button disabled={!canSave} onClick={() => onSave(f)} className="crm-btn" style={{ background: canSave ? COLORS.accent : COLORS.border, color: canSave ? "#0B0E14" : COLORS.sub, border: "none", borderRadius: 8, padding: "11px 0", fontWeight: 600, fontSize: 13, marginTop: 6 }}>
            <Check size={14} style={{ verticalAlign: -2, marginRight: 6 }} /> {data ? "Update Client" : "Add Client"}
          </button>
        </div>
      </div>
    </div>
  );
}

function ClientDetailModal({ client, payments, invoices, settings, onClose, onEdit, onOpenPrint }) {
  const totalPaid = payments.reduce((s, p) => s + p.amount, 0);
  return (
    <div style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.6)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: 12 }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: COLORS.panel, border: `1px solid ${COLORS.border}`, borderRadius: 14, padding: 22, width: 480, maxWidth: "100%", maxHeight: "88vh", overflowY: "auto" }} className="crm-scroll">
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 14 }}>
          <div>
            <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 19 }}>{client.name}</div>
            <div style={{ color: COLORS.sub, fontSize: 13, marginTop: 2 }}>{client.company}</div>
            <div style={{ marginTop: 6, display: "flex", gap: 8, alignItems: "center" }}><TypeBadge type={client.type} /><StatusPill status={client.status} /></div>
          </div>
          <X size={18} className="crm-btn" onClick={onClose} />
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: 8, fontSize: 13, marginBottom: 16, background: COLORS.panel2, borderRadius: 10, padding: 14 }}>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}><Phone size={13} color={COLORS.sub} /> {client.phone || "-"}</div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}><Mail size={13} color={COLORS.sub} /> {client.email || "-"}</div>
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}><Calendar size={13} color={COLORS.sub} /> Client since {fmtDate(client.startDate)}</div>
          {client.website && (
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              <ExternalLink size={13} color={COLORS.sub} />
              <a href={client.website.startsWith("http") ? client.website : `https://${client.website}`} target="_blank" rel="noreferrer" style={{ color: COLORS.accent, textDecoration: "none" }}>{client.website}</a>
            </div>
          )}
          <div style={{ display: "flex", gap: 8, alignItems: "center" }}><Tag size={13} color={COLORS.sub} /> {client.plan} · {fmtINR(client.amount)}/mo · billed on {client.cycleDay}th</div>
          {client.notes && <div style={{ color: COLORS.sub, fontStyle: "italic", marginTop: 4 }}>"{client.notes}"</div>}
        </div>

        <div style={{ display: "flex", gap: 8, marginBottom: 16, flexWrap: "wrap" }}>
          <a href={waLink(client.phone, reminderMessage(client, settings))} target="_blank" rel="noreferrer" className="crm-btn" style={{ background: "#25D366", color: "#fff", borderRadius: 8, padding: "8px 14px", fontSize: 12.5, fontWeight: 600, display: "flex", alignItems: "center", gap: 6, textDecoration: "none" }}>
            <MessageCircle size={14} /> WhatsApp Reminder
          </a>
          <button onClick={() => onEdit(client)} className="crm-btn" style={{ background: "transparent", border: `1px solid ${COLORS.border}`, color: COLORS.text, borderRadius: 8, padding: "8px 14px", fontSize: 12.5 }}>
            <Edit3 size={13} style={{ verticalAlign: -2, marginRight: 5 }} /> Edit Profile
          </button>
        </div>

        <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>Payment History <span style={{ color: COLORS.sub, fontWeight: 400 }}>· Total paid {fmtINR(totalPaid)}</span></div>
        <div style={{ border: `1px solid ${COLORS.border}`, borderRadius: 10, overflow: "hidden", marginBottom: 16 }}>
          {payments.length === 0 && <div style={{ padding: 16, textAlign: "center", color: COLORS.sub, fontSize: 12.5 }}>No payments recorded yet.</div>}
          {payments.map((p) => (
            <div key={p.id} style={{ display: "flex", justifyContent: "space-between", padding: "9px 12px", fontSize: 12.5, borderBottom: `1px solid ${COLORS.border}` }}>
              <span style={{ fontFamily: "'JetBrains Mono', monospace" }}>{fmtDateTime(p.date)}</span>
              <span style={{ color: COLORS.active, fontFamily: "'JetBrains Mono', monospace", fontWeight: 600 }}>{fmtINR(p.amount)}</span>
            </div>
          ))}
        </div>

        <div style={{ fontSize: 13, fontWeight: 600, marginBottom: 8 }}>Invoices</div>
        <div style={{ border: `1px solid ${COLORS.border}`, borderRadius: 10, overflow: "hidden" }}>
          {invoices.length === 0 && <div style={{ padding: 16, textAlign: "center", color: COLORS.sub, fontSize: 12.5 }}>No invoices yet.</div>}
          {invoices.map((inv) => (
            <div key={inv.id} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", padding: "9px 12px", fontSize: 12.5, borderBottom: `1px solid ${COLORS.border}` }}>
              <span>{inv.month} · {fmtINR(inv.amount)}</span>
              <div style={{ display: "flex", gap: 10, alignItems: "center" }}>
                <span style={{ color: inv.status === "paid" ? COLORS.active : COLORS.due }}>{inv.status}</span>
                <Download size={13} className="crm-btn" color={COLORS.accent} onClick={() => onOpenPrint({ invoice: inv, client })} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

function InvoicePrintModal({ invoice, client, settings, onClose }) {
  const doPrint = () => window.print();
  return (
    <div className="no-print" style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.7)", display: "flex", alignItems: "center", justifyContent: "center", zIndex: 1000, padding: 12 }} onClick={onClose}>
      <div onClick={(e) => e.stopPropagation()} style={{ background: "#fff", color: "#1a1a1a", borderRadius: 12, width: 480, maxWidth: "100%", maxHeight: "88vh", overflowY: "auto", boxShadow: "0 20px 60px rgba(0,0,0,0.5)" }}>
        <div className="invoice-print-area" style={{ padding: 36 }}>
          <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", borderBottom: "3px solid #222", paddingBottom: 16, marginBottom: 22 }}>
            <div>
              <div style={{ fontSize: 21, fontWeight: 700 }}>{settings.businessName || "Agency"}</div>
              <div style={{ fontSize: 12.5, color: "#555", marginTop: 3 }}>Invoice #{invoiceNumber(invoice)}</div>
              <div style={{ fontSize: 12.5, color: "#555" }}>Date: {fmtDate(invoice.issuedDate)}</div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: 22, fontWeight: 700, color: "#444" }}>INVOICE</div>
              <span style={{ display: "inline-block", marginTop: 6, padding: "4px 12px", borderRadius: 20, fontSize: 11.5, fontWeight: 700, background: invoice.status === "paid" ? "#d1fae5" : "#fef3c7", color: invoice.status === "paid" ? "#065f46" : "#92400e" }}>
                {invoice.status.toUpperCase()}
              </span>
            </div>
          </div>
          <div style={{ fontSize: 13, marginBottom: 18 }}>
            <strong>Billed To:</strong><br />{client.name}<br />{client.company || ""}<br />{client.phone || ""}<br />{client.email || ""}
          </div>
          <table style={{ width: "100%", borderCollapse: "collapse", marginBottom: 18 }}>
            <thead>
              <tr>
                <th style={{ textAlign: "left", fontSize: 11, color: "#666", textTransform: "uppercase", padding: "8px 6px", borderBottom: "1px solid #ddd" }}>Description</th>
                <th style={{ textAlign: "left", fontSize: 11, color: "#666", textTransform: "uppercase", padding: "8px 6px", borderBottom: "1px solid #ddd" }}>Billing Month</th>
                <th style={{ textAlign: "left", fontSize: 11, color: "#666", textTransform: "uppercase", padding: "8px 6px", borderBottom: "1px solid #ddd" }}>Amount</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td style={{ padding: "8px 6px", fontSize: 13, borderBottom: "1px solid #eee" }}>{client.plan || "Service"}</td>
                <td style={{ padding: "8px 6px", fontSize: 13, borderBottom: "1px solid #eee" }}>{invoice.month}</td>
                <td style={{ padding: "8px 6px", fontSize: 13, borderBottom: "1px solid #eee" }}>{fmtINR(invoice.amount)}</td>
              </tr>
            </tbody>
          </table>
          <div style={{ textAlign: "right", fontSize: 19, fontWeight: 700 }}>Total: {fmtINR(invoice.amount)}</div>
          {invoice.status === "paid" && <div style={{ textAlign: "right", fontSize: 12, color: "#555", marginTop: 4 }}>Paid on {fmtDateTime(invoice.paidDate)}</div>}
          <p style={{ fontSize: 12.5, color: "#555", marginTop: 34 }}>Thank you for your business — {settings.businessName || "Agency"}</p>
        </div>
        <div className="no-print" style={{ display: "flex", gap: 10, padding: "0 36px 28px 36px" }}>
          <button onClick={doPrint} className="crm-btn" style={{ flex: 1, background: COLORS.accent, border: "none", borderRadius: 8, padding: "11px 0", fontWeight: 700, fontSize: 13, color: "#0B0E14" }}>
            <Download size={14} style={{ verticalAlign: -2, marginRight: 6 }} /> Print / Save as PDF
          </button>
          <button onClick={onClose} className="crm-btn" style={{ background: "transparent", border: "1px solid #ccc", borderRadius: 8, padding: "11px 16px", fontSize: 13, color: "#333" }}>Close</button>
        </div>
      </div>
    </div>
  );
}

function SectionTitle({ title, sub }) {
  return (
    <div style={{ marginBottom: 18 }}>
      <div style={{ fontFamily: "'Space Grotesk', sans-serif", fontWeight: 700, fontSize: 21 }}>{title}</div>
      <div style={{ color: COLORS.sub, fontSize: 12.5, marginTop: 2 }}>{sub}</div>
    </div>
  );
}

function StatusPill({ status }) {
  const meta = STATUS_META[status] || STATUS_META.active;
  return (
    <span style={{ display: "inline-flex", alignItems: "center", gap: 5, fontSize: 11.5, fontWeight: 600, color: meta.color, background: `${meta.color}1A`, padding: "3px 9px", borderRadius: 20, width: "fit-content" }}>
      <span style={{ width: 6, height: 6, borderRadius: 6, background: meta.color }} />{meta.label}
    </span>
  );
}

function TypeBadge({ type }) {
  const color = TYPE_COLORS[type] || COLORS.sub;
  return <span style={{ fontSize: 11, fontWeight: 600, color, background: `${color}1A`, padding: "3px 8px", borderRadius: 6, whiteSpace: "nowrap" }}>{type}</span>;
}

function Field({ label, hint, children }) {
  return (
    <div style={{ flex: 1, display: "flex", flexDirection: "column", gap: 5 }}>
      <label style={{ fontSize: 11.5, color: COLORS.sub, fontWeight: 500 }}>{label}</label>
      {children}
      {hint && <span style={{ fontSize: 10.5, color: COLORS.sub }}>{hint}</span>}
    </div>
  );
}

const inputStyle = { background: COLORS.panel2, border: `1px solid ${COLORS.border}`, borderRadius: 7, padding: "9px 11px", color: COLORS.text, fontSize: 13, width: "100%", fontFamily: "'Inter', sans-serif" };