import { useEffect, useMemo, useState } from "react";
import { acceptInvite, getUser, handleAuthCallback, login, logout, onAuthChange } from "@netlify/identity";
import {
  LayoutDashboard, ReceiptText, Users, ChartNoAxesCombined, Settings, Search,
  Bell, Plus, ArrowUpRight, ArrowDownRight, CalendarDays, MoreHorizontal,
  CheckCircle2, Clock3, CircleAlert, X, SlidersHorizontal, ChevronDown,
  WalletCards, CircleHelp, LogOut, Menu, Download, Inbox, Eye, Undo2,
  FileText, ShieldCheck, Building2, CreditCard, Upload, FileSpreadsheet,
  TriangleAlert
} from "lucide-react";

const seedBills = [
  { id: 1, supplier: "AWS Cloud", category: "Tecnologia", due: "2026-08-24", value: 2890.40, status: "Vence hoje", color: "#f29c46" },
  { id: 2, supplier: "WeWork", category: "Escritório", due: "2026-08-26", value: 4200, status: "Agendada", color: "#7a6fea" },
  { id: 3, supplier: "Contábil Mais", category: "Serviços", due: "2026-08-28", value: 1650, status: "Pendente", color: "#ec6d79" },
  { id: 4, supplier: "Claro Empresas", category: "Telefonia", due: "2026-08-30", value: 487.90, status: "Agendada", color: "#2e9d77" },
  { id: 5, supplier: "Google Workspace", category: "Tecnologia", due: "2026-09-02", value: 739.50, status: "Pendente", color: "#4e82e6" },
  { id: 6, supplier: "Almeida Advocacia", category: "Serviços", due: "2026-09-05", value: 2300, status: "Pendente", color: "#ab72d3" },
  { id: 7, supplier: "Seguro Porto", category: "Seguros", due: "2026-08-18", value: 912.35, status: "Atrasada", color: "#d85d5d" },
  { id: 8, supplier: "Adobe", category: "Tecnologia", due: "2026-08-12", value: 389.90, status: "Paga", color: "#4e82e6" },
];

const seedReviews = [
  { id: "PG-2408-01", supplier: "AWS Cloud", document: "NF 90821", costCenter: "Produto & Tecnologia", owner: "Marina Costa", method: "Boleto", bank: "Itaú •• 1048", value: 2890.40, time: "10:30", approval: "Pendente", note: "Infraestrutura cloud — competência agosto", risk: "normal" },
  { id: "PG-2408-02", supplier: "WeWork", document: "FAT 18932", costCenter: "Operações", owner: "Lucas Lima", method: "PIX", bank: "Itaú •• 1048", value: 4200, time: "12:00", approval: "Aprovado", note: "Mensalidade do escritório — agosto", risk: "normal" },
  { id: "PG-2408-03", supplier: "Contábil Mais", document: "NF 00218", costCenter: "Financeiro", owner: "Ana Souza", method: "TED", bank: "Santander •• 5531", value: 1650, time: "14:00", approval: "Pendente", note: "Honorários contábeis mensais", risk: "normal" },
  { id: "PG-2408-04", supplier: "Data Flow Ltda.", document: "NF 77410", costCenter: "Comercial", owner: "Paulo Reis", method: "PIX", bank: "Itaú •• 1048", value: 7850, time: "15:30", approval: "Em revisão", note: "Licença anual — valor acima da média", risk: "attention" },
];

const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });
const dateFmt = (value) => new Intl.DateTimeFormat("pt-BR", { day: "2-digit", month: "short" })
  .format(new Date(`${value}T12:00:00`)).replace(".", "");

const importColumns = ["fornecedor", "documento", "centro_de_custo", "responsavel", "forma_pagamento", "banco", "valor", "vencimento", "horario", "observacao"];
const isLocal = ["localhost", "127.0.0.1"].includes(window.location.hostname);
const normalizeHeader = (value) => String(value || "").trim().toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-z0-9]+/g, "_").replace(/^_|_$/g, "");
const parseMoney = (value) => {
  if (typeof value === "number") return value;
  const text = String(value || "").replace(/R\$/gi, "").replace(/\s/g, "");
  return Number(text.includes(",") ? text.replace(/\./g, "").replace(",", ".") : text);
};
const toISODate = (value) => {
  if (value instanceof Date && !Number.isNaN(value.valueOf())) return value.toISOString().slice(0, 10);
  const text = String(value || "").trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(text)) return text;
  const match = text.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})$/);
  return match ? `${match[3]}-${match[2].padStart(2, "0")}-${match[1].padStart(2, "0")}` : "";
};
const csvRows = (text) => {
  const first = text.split(/\r?\n/, 1)[0];
  const delimiter = (first.match(/;/g) || []).length >= (first.match(/,/g) || []).length ? ";" : ",";
  const rows = []; let row = []; let cell = ""; let quoted = false;
  for (let i = 0; i < text.length; i++) { const char = text[i]; const next = text[i + 1];
    if (char === '"' && quoted && next === '"') { cell += '"'; i++; }
    else if (char === '"') quoted = !quoted;
    else if (char === delimiter && !quoted) { row.push(cell.trim()); cell = ""; }
    else if ((char === "\n" || char === "\r") && !quoted) { if (char === "\r" && next === "\n") i++; row.push(cell.trim()); if (row.some(Boolean)) rows.push(row); row = []; cell = ""; }
    else cell += char;
  }
  row.push(cell.trim()); if (row.some(Boolean)) rows.push(row); return rows;
};

function saveTextFile(name, content, type = "text/csv;charset=utf-8") {
  const url = URL.createObjectURL(new Blob(["\ufeff", content], { type }));
  const link = document.createElement("a"); link.href = url; link.download = name; link.click(); URL.revokeObjectURL(url);
}

function downloadTemplate() {
  const example = [importColumns, ["Energia Sul", "NF 12345", "Operações", "Ana Souza", "Boleto", "Itaú •• 1048", "1250,90", "25/08/2026", "14:30", "Conta de energia — agosto"]];
  saveTextFile("modelo-contas-a-pagar.csv", example.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(";")).join("\r\n"));
}

const nav = [
  ["Revisão do dia", LayoutDashboard], ["Contas a pagar", ReceiptText], ["Fornecedores", Users],
  ["Relatórios", ChartNoAxesCombined], ["Configurações", Settings],
];

function Status({ value }) {
  const icon = value === "Paga" ? <CheckCircle2 /> : value === "Atrasada" ? <CircleAlert /> : <Clock3 />;
  return <span className={`status status-${value.toLowerCase().replace(" ", "-")}`}>{icon}{value}</span>;
}

function Metric({ label, value, detail, tone, icon: Icon, trend }) {
  return <article className="metric-card">
    <div className={`metric-icon ${tone}`}><Icon /></div>
    <div className="metric-copy"><span>{label}</span><strong>{value}</strong>
      <small className={trend === "up" ? "good" : trend === "down" ? "warn" : ""}>
        {trend === "up" && <ArrowUpRight />}{trend === "down" && <ArrowDownRight />}{detail}
      </small>
    </div>
  </article>;
}

function BillModal({ onClose, onSave }) {
  const [form, setForm] = useState({ supplier: "", category: "Tecnologia", due: "2026-08-25", value: "" });
  const change = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const submit = (e) => {
    e.preventDefault();
    if (!form.supplier.trim() || !Number(form.value)) return;
    onSave({ ...form, value: Number(form.value), id: Date.now(), status: "Pendente", color: "#2e9d77" });
  };
  return <div className="modal-backdrop" onMouseDown={onClose}>
    <div className="modal" onMouseDown={(e) => e.stopPropagation()}>
      <button className="close" onClick={onClose} aria-label="Fechar"><X /></button>
      <span className="eyebrow">NOVA DESPESA</span><h2>Cadastrar conta</h2>
      <p>Adicione os dados da cobrança para acompanhar o vencimento.</p>
      <form onSubmit={submit}>
        <label>Fornecedor<input name="supplier" placeholder="Ex.: Energia Sul" value={form.supplier} onChange={change} autoFocus /></label>
        <div className="form-row">
          <label>Categoria<select name="category" value={form.category} onChange={change}><option>Tecnologia</option><option>Serviços</option><option>Escritório</option><option>Telefonia</option><option>Seguros</option><option>Outros</option></select></label>
          <label>Vencimento<input type="date" name="due" value={form.due} onChange={change} /></label>
        </div>
        <label>Valor (R$)<input type="number" min="0.01" step="0.01" name="value" placeholder="0,00" value={form.value} onChange={change} /></label>
        <div className="modal-actions"><button type="button" className="secondary" onClick={onClose}>Cancelar</button><button className="primary">Adicionar conta</button></div>
      </form>
    </div>
  </div>;
}

function ImportModal({ existingDocuments, onClose, onConfirm }) {
  const [preview, setPreview] = useState([]);
  const [errors, setErrors] = useState([]);
  const [fileName, setFileName] = useState("");
  const [loading, setLoading] = useState(false);

  const readFile = async (file) => {
    if (!file) return; setLoading(true); setFileName(file.name); setErrors([]); setPreview([]);
    try {
      let rows;
      if (file.name.toLowerCase().endsWith(".xlsx")) {
        const { default: readXlsxFile } = await import("read-excel-file/browser");
        rows = await readXlsxFile(file);
      } else rows = csvRows(await file.text());
      if (rows.length < 2) throw new Error("O arquivo não possui lançamentos.");
      const headers = rows[0].map(normalizeHeader);
      const missing = importColumns.filter(column => !headers.includes(column));
      if (missing.length) throw new Error(`Colunas ausentes: ${missing.join(", ")}.`);
      const foundErrors = [];
      const mapped = rows.slice(1).map((row, index) => {
        const raw = Object.fromEntries(headers.map((header, col) => [header, row[col]]));
        const item = { row: index + 2, supplier: String(raw.fornecedor || "").trim(), document: String(raw.documento || "").trim(), costCenter: String(raw.centro_de_custo || "").trim(), owner: String(raw.responsavel || "").trim(), method: String(raw.forma_pagamento || "").trim(), bank: String(raw.banco || "").trim(), value: parseMoney(raw.valor), due: toISODate(raw.vencimento), time: String(raw.horario || "09:00").slice(0, 5), note: String(raw.observacao || "").trim() };
        if (!item.supplier) foundErrors.push(`Linha ${item.row}: fornecedor não informado.`);
        if (!item.document) foundErrors.push(`Linha ${item.row}: documento não informado.`);
        if (!item.value || item.value <= 0) foundErrors.push(`Linha ${item.row}: valor inválido.`);
        if (!item.due) foundErrors.push(`Linha ${item.row}: vencimento inválido.`);
        if (existingDocuments.has(item.document.toLowerCase())) foundErrors.push(`Linha ${item.row}: documento ${item.document} já importado.`);
        return item;
      });
      const documents = new Set();
      mapped.forEach(item => { const key = item.document.toLowerCase(); if (key && documents.has(key)) foundErrors.push(`Linha ${item.row}: documento ${item.document} duplicado no arquivo.`); documents.add(key); });
      setErrors(foundErrors); setPreview(mapped);
    } catch (error) { setErrors([error.message || "Não foi possível ler o arquivo."]); }
    finally { setLoading(false); }
  };

  return <div className="modal-backdrop" onMouseDown={onClose}><div className="modal import-modal" onMouseDown={e => e.stopPropagation()}>
    <button className="close" onClick={onClose} aria-label="Fechar"><X /></button>
    <span className="eyebrow">IMPORTAÇÃO SEGURA</span><h2>Importar contas</h2><p>Use o modelo para validar os dados antes de criar a pauta da diretoria.</p>
    <label className="drop-zone"><input type="file" accept=".xlsx,.csv" onChange={e => readFile(e.target.files?.[0])} /><FileSpreadsheet /><strong>{loading ? "Lendo arquivo..." : fileName || "Selecionar Excel ou CSV"}</strong><span>Formatos aceitos: .xlsx e .csv</span></label>
    <button className="template-link" onClick={downloadTemplate}><Download />Baixar planilha modelo</button>
    {errors.length > 0 && <div className="import-errors"><TriangleAlert /><div><strong>Corrija antes de importar</strong>{errors.slice(0, 6).map(error => <span key={error}>{error}</span>)}{errors.length > 6 && <span>e mais {errors.length - 6} inconsistências…</span>}</div></div>}
    {preview.length > 0 && errors.length === 0 && <div className="import-success"><CheckCircle2 /><div><strong>{preview.length} lançamentos validados</strong><span>Total: {brl.format(preview.reduce((sum, item) => sum + item.value, 0))}</span></div></div>}
    {preview.length > 0 && <div className="import-preview"><div><strong>Fornecedor</strong><strong>Documento</strong><strong>Vencimento</strong><strong>Valor</strong></div>{preview.slice(0, 4).map(item => <div key={`${item.row}-${item.document}`}><span>{item.supplier || "—"}</span><span>{item.document || "—"}</span><span>{item.due ? dateFmt(item.due) : "—"}</span><span>{item.value ? brl.format(item.value) : "—"}</span></div>)}</div>}
    <div className="modal-actions"><button className="secondary" onClick={onClose}>Cancelar</button><button className="primary" disabled={!preview.length || errors.length > 0 || loading} onClick={() => onConfirm(preview)}><Upload />Importar e criar pauta</button></div>
  </div></div>;
}

function LoginScreen({ onLogin }) {
  const [email, setEmail] = useState(""); const [password, setPassword] = useState(""); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const submit = async (event) => { event.preventDefault(); setBusy(true); setError(""); try { onLogin(await login(email, password)); } catch { setError("Não foi possível entrar. Confira seus dados ou solicite um convite."); } finally { setBusy(false); } };
  return <main className="login-screen"><section className="login-card"><div className="brand login-brand"><div className="brand-mark"><span></span><span></span><span></span></div><strong>Pagamentos</strong></div><span className="eyebrow">ACESSO PROTEGIDO</span><h1>Revisão financeira</h1><p>Entre com o acesso corporativo enviado pelo administrador.</p><form onSubmit={submit}><label>E-mail<input type="email" value={email} onChange={e => setEmail(e.target.value)} required autoFocus /></label><label>Senha<input type="password" value={password} onChange={e => setPassword(e.target.value)} required /></label>{error && <div className="login-error"><TriangleAlert />{error}</div>}<button className="primary" disabled={busy}>{busy ? "Entrando…" : "Entrar no painel"}</button></form><small>O painel não utiliza nem armazena sua credencial do banco de dados.</small></section></main>;
}

function InviteScreen({ token, onAccepted }) {
  const [password, setPassword] = useState(""); const [confirmation, setConfirmation] = useState(""); const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const submit = async (event) => { event.preventDefault(); setError(""); if (password.length < 8) return setError("Use uma senha com pelo menos 8 caracteres."); if (password !== confirmation) return setError("As senhas não coincidem."); setBusy(true); try { onAccepted(await acceptInvite(token, password)); } catch { setError("O convite expirou ou já foi utilizado. Solicite um novo convite."); } finally { setBusy(false); } };
  return <main className="login-screen"><section className="login-card"><div className="brand login-brand"><div className="brand-mark"><span></span><span></span><span></span></div><strong>Pagamentos</strong></div><span className="eyebrow">PRIMEIRO ACESSO</span><h1>Crie sua senha</h1><p>Finalize o convite para acessar a revisão financeira.</p><form onSubmit={submit}><label>Nova senha<input type="password" value={password} onChange={e => setPassword(e.target.value)} minLength="8" required autoFocus /></label><label>Confirmar senha<input type="password" value={confirmation} onChange={e => setConfirmation(e.target.value)} minLength="8" required /></label>{error && <div className="login-error"><TriangleAlert />{error}</div>}<button className="primary" disabled={busy}>{busy ? "Ativando acesso…" : "Ativar minha conta"}</button></form><small>Sua senha pertence somente ao painel Pagamentos e não tem relação com a credencial do banco financeiro.</small></section></main>;
}

export default function App() {
  const [bills, setBills] = useState(() => {
    if (!isLocal) return [];
    try { return JSON.parse(localStorage.getItem("fluxo-bills")) || seedBills; } catch { return seedBills; }
  });
  const [active, setActive] = useState("Revisão do dia");
  const [reviews, setReviews] = useState(() => {
    if (!isLocal) return [];
    try { return JSON.parse(localStorage.getItem("fluxo-reviews")) || seedReviews; } catch { return seedReviews; }
  });
  const [user, setUser] = useState(isLocal ? { id: "local-demo", email: "demo@fluxo.local", name: "Rafael Martins" } : null);
  const [authLoading, setAuthLoading] = useState(!isLocal);
  const [inviteToken, setInviteToken] = useState(null);
  const [dataLoading, setDataLoading] = useState(false);
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState("Todas");
  const [modal, setModal] = useState(false);
  const [importModal, setImportModal] = useState(false);
  const [menu, setMenu] = useState(false);
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (isLocal) return;
    let mounted = true;
    (async () => { try { const result = await handleAuthCallback(); if (result?.type === "invite" && result.token) { if (mounted) setInviteToken(result.token); } else if (mounted) setUser(await getUser()); } finally { if (mounted) setAuthLoading(false); } })();
    const unsubscribe = onAuthChange((_event, currentUser) => { if (mounted) setUser(currentUser); });
    return () => { mounted = false; unsubscribe?.(); };
  }, []);

  useEffect(() => {
    if (!user || isLocal) return;
    setDataLoading(true);
    fetch("/api/payments").then(async response => { if (response.status === 401) { setUser(null); return; } if (!response.ok) throw new Error(); const data = await response.json(); const payments = data.payments || []; setReviews(payments); setBills(payments.map(item => ({ id: item.id, supplier: item.supplier, category: item.costCenter, due: item.due, value: item.value, status: item.approval === "Aprovado" ? "Paga" : item.due < new Date().toISOString().slice(0, 10) ? "Atrasada" : "Pendente", color: "#2e9d77", document: item.document }))); }).catch(() => setNotice("Não foi possível carregar os dados compartilhados.")).finally(() => setDataLoading(false));
  }, [user]);

  const persist = (next) => { setBills(next); localStorage.setItem("fluxo-bills", JSON.stringify(next)); };
  const filtered = useMemo(() => bills.filter((b) => {
    const matches = `${b.supplier} ${b.category}`.toLowerCase().includes(query.toLowerCase());
    return matches && (filter === "Todas" || b.status === filter);
  }), [bills, query, filter]);
  const totalOpen = bills.filter(b => b.status !== "Paga").reduce((sum, b) => sum + b.value, 0);
  const dueSoon = bills.filter(b => ["Vence hoje", "Pendente", "Agendada"].includes(b.status)).slice(0, 5);

  const addBill = (bill) => { persist([bill, ...bills]); setModal(false); setNotice("Conta adicionada com sucesso."); setTimeout(() => setNotice(""), 3000); };
  const pay = (id) => { persist(bills.map(b => b.id === id ? { ...b, status: "Paga" } : b)); setNotice("Pagamento registrado."); setTimeout(() => setNotice(""), 3000); };
  const updateReview = async (id, approval) => {
    const reason = approval === "Devolvido" ? window.prompt("Informe o motivo da devolução:") : "";
    if (approval === "Devolvido" && (!reason || reason.trim().length < 3)) return;
    if (!isLocal) {
      const response = await fetch(`/api/payments/${id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ approval, reason }) });
      if (!response.ok) { const data = await response.json().catch(() => ({})); setNotice(data.error || "Não foi possível atualizar o pagamento."); return; }
    }
    const next = reviews.map(item => item.id === id ? { ...item, approval } : item);
    setReviews(next); localStorage.setItem("fluxo-reviews", JSON.stringify(next));
    setNotice(approval === "Aprovado" ? "Pagamento aprovado pela diretoria." : "Pagamento devolvido para ajuste.");
    setTimeout(() => setNotice(""), 3000);
  };
  const reviewTotal = reviews.reduce((sum, item) => sum + item.value, 0);
  const approvedItems = reviews.filter(item => item.approval === "Aprovado");
  const approvedTotal = approvedItems.reduce((sum, item) => sum + item.value, 0);
  const progress = reviews.length ? Math.round((approvedItems.length / reviews.length) * 100) : 0;
  const importPayments = async (items) => {
    const stamp = Date.now();
    let newReviews = items.map((item, index) => ({ id: `IMP-${stamp}-${index + 1}`, supplier: item.supplier, document: item.document, costCenter: item.costCenter || "Não informado", owner: item.owner || "Não informado", method: item.method || "Não informado", bank: item.bank || "Não informado", value: item.value, due: item.due, time: item.time || "09:00", approval: "Pendente", note: item.note || `Vencimento ${dateFmt(item.due)}`, risk: "normal" }));
    if (!isLocal) {
      const response = await fetch("/api/payments", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ items: newReviews }) });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) { setNotice(data.error || "A importação não pôde ser concluída."); return; }
      newReviews = data.payments;
    }
    const newBills = items.map((item, index) => ({ id: stamp + index, supplier: item.supplier, category: item.costCenter || "Importado", due: item.due, value: item.value, status: item.due === "2026-08-24" ? "Vence hoje" : "Pendente", color: "#2e9d77", document: item.document }));
    const nextReviews = [...newReviews, ...reviews]; setReviews(nextReviews); localStorage.setItem("fluxo-reviews", JSON.stringify(nextReviews)); persist([...newBills, ...bills]);
    setImportModal(false); setNotice(`${items.length} contas importadas e enviadas para revisão.`); setTimeout(() => setNotice(""), 3500);
  };
  const exportReviews = () => {
    const rows = [["id", "fornecedor", "documento", "centro_de_custo", "responsavel", "forma_pagamento", "banco", "valor", "horario", "status"], ...reviews.map(i => [i.id, i.supplier, i.document, i.costCenter, i.owner, i.method, i.bank, i.value.toFixed(2).replace(".", ","), i.time, i.approval])];
    saveTextFile("pauta-diretoria-2026-08-24.csv", rows.map(row => row.map(cell => `"${String(cell).replace(/"/g, '""')}"`).join(";")).join("\r\n"));
  };

  if (authLoading) return <div className="app-loading"><div className="brand-mark"><span></span><span></span><span></span></div><span>Protegendo o painel…</span></div>;
  if (inviteToken) return <InviteScreen token={inviteToken} onAccepted={acceptedUser => { setInviteToken(null); setUser(acceptedUser); window.history.replaceState({}, document.title, window.location.pathname); }} />;
  if (!user) return <LoginScreen onLogin={setUser} />;

  const signOut = async () => { if (!isLocal) await logout(); setUser(null); };
  return <div className="app-shell">
    <aside className={menu ? "sidebar open" : "sidebar"}>
      <div className="brand"><div className="brand-mark"><span></span><span></span><span></span></div><strong>Pagamentos</strong></div>
      <button className="mobile-close" onClick={() => setMenu(false)}><X /></button>
      <nav>{nav.map(([label, Icon]) => <button key={label} className={active === label ? "active" : ""} onClick={() => { setActive(label); setMenu(false); }}><Icon />{label}</button>)}</nav>
      <div className="sidebar-bottom">
        <div className="help-card"><CircleHelp /><strong>Precisa de ajuda?</strong><span>Acesse nossa central</span><button>Ver central</button></div>
        <button className="profile" onClick={signOut}><span>{String(user.name || user.email).slice(0, 2).toUpperCase()}</span><div><strong>{user.name || user.email}</strong><small>{isLocal ? "Ambiente local" : "Usuário autenticado"}</small></div><LogOut /></button>
      </div>
    </aside>

    <main>
      <header>
        <button className="hamburger" onClick={() => setMenu(true)}><Menu /></button>
        <div className="search"><Search /><input aria-label="Buscar" placeholder="Buscar conta, fornecedor..." value={query} onChange={e => setQuery(e.target.value)} /><kbd>⌘ K</kbd></div>
        <button className="notification" aria-label="Notificações"><Bell /><span></span></button>
        <button className="secondary top-import" onClick={() => setImportModal(true)}><Upload />Importar</button>
        <button className="primary top-add" onClick={() => setModal(true)}><Plus />Nova conta</button>
      </header>

      <div className="content">
        {active === "Revisão do dia" ? <>
          <section className="page-title"><div><span className="eyebrow">SEGUNDA-FEIRA, 24 DE AGOSTO</span><h1>Revisão de pagamentos</h1><p>Valide os pagamentos programados para hoje antes do envio ao banco.</p></div><button className="period"><CalendarDays />Hoje<ChevronDown /></button></section>

          <section className="review-summary">
            <div><span>Programado para hoje</span><strong>{brl.format(reviewTotal)}</strong><small>{reviews.length} pagamentos em lote</small></div>
            <div><span>Já aprovado</span><strong>{brl.format(approvedTotal)}</strong><small>{approvedItems.length} de {reviews.length} pagamentos</small></div>
            <div><span>Aguardando diretoria</span><strong>{reviews.length - approvedItems.length}</strong><small>{reviews.some(item => item.risk === "attention" && item.approval !== "Aprovado") ? "1 item requer atenção" : "Nenhuma divergência"}</small></div>
            <div className="approval-progress"><div className="progress-head"><span>Progresso da rodada</span><strong>{progress}%</strong></div><div className="progress"><i style={{width:`${progress}%`}}></i></div><small>O lote só será liberado após 100% das revisões.</small></div>
          </section>

          <section className="panel review-panel">
            <div className="panel-head review-head"><div><span className="eyebrow">MESA DE APROVAÇÃO</span><h3>Pagamentos do dia</h3><p>Confira favorecido, documento, alocação e dados de pagamento.</p></div><div className="review-legend"><span><i className="attention-dot"></i>Requer atenção</span><button className="secondary" onClick={exportReviews}><Download />Exportar pauta</button></div></div>
            {dataLoading ? <div className="empty"><Clock3 /><h3>Carregando pauta…</h3></div> : <ReviewTable items={reviews} onUpdate={updateReview} />}
          </section>

          <section className="metrics">
            <Metric label="Total a pagar" value={brl.format(totalOpen)} detail="8,4% vs. mês anterior" trend="down" icon={WalletCards} tone="orange" />
            <Metric label="Vence nos próximos 7 dias" value={brl.format(9227.80)} detail="5 contas pendentes" icon={Clock3} tone="violet" />
            <Metric label="Pagas este mês" value={brl.format(18492.65)} detail="12,6% vs. mês anterior" trend="up" icon={CheckCircle2} tone="green" />
            <Metric label="Contas atrasadas" value={brl.format(912.35)} detail="1 conta requer atenção" trend="down" icon={CircleAlert} tone="red" />
          </section>

          <section className="insights-grid">
            <article className="panel flow-panel">
              <div className="panel-head"><div><span className="eyebrow">FLUXO DE PAGAMENTOS</span><h3>Previsto x realizado</h3></div><button><MoreHorizontal /></button></div>
              <div className="legend"><span><i className="planned"></i>Previsto</span><span><i className="done"></i>Realizado</span></div>
              <div className="chart">
                <div className="y-labels"><span>30k</span><span>20k</span><span>10k</span><span>0</span></div>
                <div className="bars">{[[62,48,"Abr"],[80,61,"Mai"],[56,45,"Jun"],[90,70,"Jul"],[72,54,"Ago"],[66,18,"Set"]].map(([a,b,m]) => <div className="bar-group" key={m}><div className="bar-pair"><i style={{height:`${a}%`}}></i><i style={{height:`${b}%`}}></i></div><span>{m}</span></div>)}</div>
              </div>
            </article>
            <article className="panel categories-panel">
              <div className="panel-head"><div><span className="eyebrow">POR CATEGORIA</span><h3>Distribuição de gastos</h3></div><button><MoreHorizontal /></button></div>
              <div className="donut-row"><div className="donut"><div><strong>R$ 38,7k</strong><span>Total</span></div></div>
                <div className="category-list">
                  <div><i className="c1"></i><span>Tecnologia</span><strong>38%</strong></div><div><i className="c2"></i><span>Serviços</span><strong>27%</strong></div><div><i className="c3"></i><span>Escritório</span><strong>21%</strong></div><div><i className="c4"></i><span>Outros</span><strong>14%</strong></div>
                </div></div>
            </article>
          </section>

          <section className="panel bills-panel">
            <div className="panel-head"><div><span className="eyebrow">PRÓXIMOS VENCIMENTOS</span><h3>Contas que precisam da sua atenção</h3></div><button className="text-button" onClick={() => setActive("Contas a pagar")}>Ver todas <ArrowUpRight /></button></div>
            <BillTable bills={dueSoon} onPay={pay} />
          </section>
        </> : active === "Contas a pagar" ? <>
          <section className="page-title list-title"><div><span className="eyebrow">FINANCEIRO</span><h1>Contas a pagar</h1><p>Gerencie vencimentos, pagamentos e despesas em um só lugar.</p></div><button className="primary" onClick={() => setModal(true)}><Plus />Nova conta</button></section>
          <section className="panel filters"><div className="filter-search"><Search /><input placeholder="Buscar por fornecedor ou categoria" value={query} onChange={e => setQuery(e.target.value)} /></div><div className="filter-chips">{["Todas","Pendente","Agendada","Paga","Atrasada"].map(f => <button className={filter === f ? "selected" : ""} onClick={() => setFilter(f)} key={f}>{f}</button>)}</div><button className="secondary"><SlidersHorizontal />Filtros</button><button className="secondary"><Download />Exportar</button></section>
          <section className="panel bills-panel full-list"><div className="panel-head"><div><span className="eyebrow">LANÇAMENTOS</span><h3>{filtered.length} contas encontradas</h3></div></div>{filtered.length ? <BillTable bills={filtered} onPay={pay} /> : <div className="empty"><Inbox /><h3>Nenhuma conta encontrada</h3><p>Tente limpar os filtros ou cadastre uma nova conta.</p></div>}</section>
        </> : <section className="placeholder panel"><div className="placeholder-icon">{active === "Fornecedores" ? <Users /> : active === "Relatórios" ? <ChartNoAxesCombined /> : <Settings />}</div><span className="eyebrow">EM BREVE</span><h1>{active}</h1><p>Este módulo está preparado para a próxima etapa do projeto.</p><button className="secondary" onClick={() => setActive("Revisão do dia")}>Voltar à revisão do dia</button></section>}
      </div>
    </main>
    {modal && <BillModal onClose={() => setModal(false)} onSave={addBill} />}
    {importModal && <ImportModal existingDocuments={new Set([...reviews.map(i => i.document?.toLowerCase()), ...bills.map(i => i.document?.toLowerCase())].filter(Boolean))} onClose={() => setImportModal(false)} onConfirm={importPayments} />}
    {notice && <div className="toast"><CheckCircle2 />{notice}</div>}
  </div>;
}

function ReviewTable({ items, onUpdate }) {
  if (!items.length) return <div className="empty review-empty"><Inbox /><h3>Nenhum pagamento na pauta</h3><p>Importe uma planilha validada para iniciar a revisão da diretoria.</p></div>;
  return <div className="review-list">{items.map(item => <article className={item.risk === "attention" ? "review-item attention" : "review-item"} key={item.id}>
    <div className="review-main">
      <div className="review-time"><strong>{item.time}</strong><span>{item.id}</span></div>
      <div className="review-supplier"><div className="doc-icon"><FileText /></div><div><strong>{item.supplier}</strong><span>{item.document} · {item.note}</span></div></div>
      <div className="review-value"><span>VALOR</span><strong>{brl.format(item.value)}</strong>{item.risk === "attention" && <small><CircleAlert /> Acima da média</small>}</div>
      <span className={`approval approval-${item.approval.toLowerCase().replace(" ", "-")}`}>{item.approval === "Aprovado" ? <CheckCircle2 /> : item.approval === "Em revisão" ? <Eye /> : <Clock3 />}{item.approval}</span>
    </div>
    <div className="review-detail">
      <div><Building2 /><span>Centro de custo<small>{item.costCenter}</small></span></div>
      <div><CreditCard /><span>Pagamento<small>{item.method} · {item.bank}</small></span></div>
      <div><ShieldCheck /><span>Responsável<small>{item.owner}</small></span></div>
      <div className="review-actions"><button className="ghost-action"><Eye />Ver documentos</button>{item.approval !== "Aprovado" ? <><button className="return-action" onClick={() => onUpdate(item.id, "Devolvido")}><Undo2 />Devolver</button><button className="approve-action" onClick={() => onUpdate(item.id, "Aprovado")}><CheckCircle2 />Aprovar</button></> : <button className="approved-action" disabled><CheckCircle2 />Revisado</button>}</div>
    </div>
  </article>)}</div>;
}

function BillTable({ bills, onPay }) {
  return <div className="table-wrap"><table><thead><tr><th>Fornecedor</th><th>Categoria</th><th>Vencimento</th><th>Valor</th><th>Status</th><th></th></tr></thead><tbody>{bills.map(b => <tr key={b.id}><td><span className="supplier-logo" style={{background:b.color}}>{b.supplier.slice(0,2).toUpperCase()}</span><strong>{b.supplier}</strong></td><td>{b.category}</td><td>{dateFmt(b.due)}</td><td><strong>{brl.format(b.value)}</strong></td><td><Status value={b.status} /></td><td>{b.status !== "Paga" ? <button className="pay-button" onClick={() => onPay(b.id)}>Pagar</button> : <button className="icon-button"><MoreHorizontal /></button>}</td></tr>)}</tbody></table></div>;
}
