import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Activity,
  BarChart3,
  Bell,
  CalendarDays,
  Clock,
  Boxes,
  BriefcaseBusiness,
  CheckCircle2,
  ChevronRight,
  ClipboardList,
  Copy,
  FileText,
  Gauge,
  Eye,
  EyeOff,
  LogOut,
  Menu,
  Network,
  Plus,
  RefreshCw,
  Settings,
  ShieldCheck,
  Users,
  MapPin,
  Map,
  UserPlus,
  Pencil,
  Save,
  X,
  Search,
} from "lucide-react";
import "./tokens.css";
import "./styles.css";
import "./preview-reference.css";
import { Dialog } from "./components/Dialog.jsx";
import { ProtocolsPageV2, RequestsPageV2, CommunicationPageV2 } from "./pages/OperationalPages.jsx";
import { RequestsPageV3, CommunicationPageV3 } from "./pages/OperationalPagesV3.jsx";
import {
  AdminRegionalsPageV2,
  AdminCitiesPage,
  AdminAccountManager,
  AdminRolesPage,
  AdminSettingsHubWithSync,
} from "./adminPages.jsx";
SettingsPage = AdminSettingsHubWithSync;
RegionalsPage = AdminRegionalsPageV2;
CitiesPage = AdminCitiesPage;
AccountManager = AdminAccountManager;
const nav = [
  ["Visão geral", Gauge, "dashboard"],
  ["Ordens de instalação", ClipboardList, "service-orders-installation"],
  ["Mudanças de endereço", MapPin, "service-orders-address"],
  ["Protocolos", ClipboardList, "protocols"],
  ["Comunicação", Bell, "communication"],
  ["Solicitações", FileText, "requests"],
  ["Projetos", BriefcaseBusiness, "projects"],
  ["Atividades", CheckCircle2, "activities"],
  ["Qualidade e SLA", ShieldCheck, "quality"],
  ["Capacidade", BarChart3, "capacity"],
  ["Relatórios", BarChart3, "reports"],
];
const admin = [["Configurações", Settings, "settings"]];
async function api(path, o = {}) {
  const r = await fetch(`/api${path}`, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(o.headers || {}) },
    ...o,
  });
  const b = r.status === 204 ? null : await r.json().catch(() => ({}));
  if (!r.ok) throw Error(b?.error || `HTTP_${r.status}`);
  return b;
}
function PasswordInput({
  value,
  onChange,
  label = "Senha",
  autoComplete = "new-password",
}) {
  const [show, setShow] = useState(false);
  return (
    <label>
      {label}
      <div className="password-field">
        <input
          type={show ? "text" : "password"}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          autoComplete={autoComplete}
          required
        />
        <button
          type="button"
          className="password-toggle"
          aria-label={show ? "Ocultar senha" : "Mostrar senha"}
          onClick={() => setShow(!show)}
        >
          {show ? <EyeOff size={17} /> : <Eye size={17} />}
        </button>
      </div>
    </label>
  );
}
function Login({ done }) {
  const [mode, setMode] = useState("password"),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [code, setCode] = useState(""),
    [newPassword, setNewPassword] = useState(""),
    [challenge, setChallenge] = useState(""),
    [qr, setQr] = useState(null),
    [secret, setSecret] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  useEffect(() => {
    document.title =
      mode === "password" ? "NEXO | Login" : "NEXO | Autenticação";
  }, [mode]);
  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      if (mode === "password") {
        const r = await api("/auth/login", {
          method: "POST",
          body: JSON.stringify({ email, password }),
        });
        setChallenge(r.challenge);
        if (r.next === "enroll") {
          const q = await api(`/auth/mfa/enroll/${r.challenge}`);
          setQr(q.qrDataUrl);
          setSecret(q.secret);
          setMode("enroll");
        } else setMode("verify");
      } else if (mode === "enroll") {
        await api("/auth/mfa/enroll", {
          method: "POST",
          body: JSON.stringify({ challenge, code }),
        });
        done();
      } else if (mode === "verify") {
        await api("/auth/mfa/verify", {
          method: "POST",
          body: JSON.stringify({ challenge, code }),
        });
        done();
      } else if (mode === "recovery-start") {
        const r = await api("/auth/password/recovery/start", {
          method: "POST",
          body: JSON.stringify({ email }),
        });
        if (!r.challenge) throw Error("RECOVERY_NOT_AVAILABLE");
        setChallenge(r.challenge);
        setMode("recovery-complete");
      } else {
        await api("/auth/password/recovery/complete", {
          method: "POST",
          body: JSON.stringify({ challenge, code, password: newPassword }),
        });
        setMode("password");
        setPassword("");
        setCode("");
      }
    } catch (x) {
      setError(
        x.message === "INVALID_MFA_CODE"
          ? "Código inválido ou expirado."
          : x.message === "RECOVERY_NOT_AVAILABLE"
            ? "Não foi possível iniciar a recuperação."
            : x.message.includes("429")
              ? "Muitas tentativas. Aguarde alguns minutos e tente novamente."
              : "Não foi possível concluir esta etapa.",
      );
    } finally {
      setBusy(false);
    }
  }
  const title =
    mode === "enroll"
      ? "Cadastre seu Authenticator"
      : mode === "verify"
        ? "Confirme seu Authenticator"
        : mode === "recovery-start"
          ? "Recuperar senha"
          : mode === "recovery-complete"
            ? "Defina uma nova senha"
            : "Entrar no NEXO";
  return (
    <main className="auth-shell">
      <section className="auth-art">
        <img src="/nexo-logo.png" alt="NEXO" />
        <div>
          <span>Gestão de implantação</span>
          <h1>
            Da demanda
            <br />à conexão.
          </h1>
          <p>
            Organize protocolos, equipes e decisões em um único fluxo
            operacional.
          </p>
        </div>
      </section>
      <section className="auth-panel">
        <div className="auth-card">
          <img className="auth-mark" src="/nexo-logo.png" alt="NEXO" />
          <p className="eyebrow">ACESSO SEGURO</p>
          <h2>{title}</h2>
          {mode === "enroll" && (
            <p className="muted">
              Abra o Google Authenticator, leia o QR Code e informe o código
              gerado.
            </p>
          )}
          {mode === "verify" && (
            <p className="muted">
              Informe o código de 6 dígitos do seu Authenticator.
            </p>
          )}
          {mode === "password" && (
            <p className="muted">
              Use suas credenciais corporativas para continuar.
            </p>
          )}
          <form onSubmit={submit}>
            {mode === "password" && (
              <>
                <label>
                  E-mail
                  <input
                    type="email"
                    autoComplete="username"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    required
                  />
                </label>
                <PasswordInput
                  label="Senha"
                  value={password}
                  onChange={setPassword}
                  autoComplete="current-password"
                />
              </>
            )}
            {(mode === "enroll" ||
              mode === "verify" ||
              mode === "recovery-complete") && (
              <label>
                Código do Authenticator
                <input
                  inputMode="numeric"
                  maxLength="6"
                  value={code}
                  onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
                  required
                />
              </label>
            )}
            {mode === "enroll" && qr && (
              <div className="mfa-qr">
                <img src={qr} alt="QR Code para cadastrar o Authenticator" />
                <code>{secret}</code>
              </div>
            )}
            {mode === "recovery-start" && (
              <label>
                E-mail
                <input
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                />
              </label>
            )}
            {mode === "recovery-complete" && (
              <PasswordInput
                label="Nova senha"
                value={newPassword}
                onChange={setNewPassword}
              />
            )}{" "}
            {error && <div className="alert danger">{error}</div>}
            <button className="primary wide" disabled={busy}>
              {busy
                ? "Processando..."
                : mode === "password"
                  ? "Continuar"
                  : mode === "enroll"
                    ? "Ativar Authenticator"
                    : mode === "verify"
                      ? "Validar código"
                      : mode === "recovery-start"
                        ? "Enviar"
                        : "Alterar senha"}
              <ChevronRight size={18} />
            </button>
          </form>
          {mode === "password" && (
            <button
              className="link-button"
              onClick={() => {
                setMode("recovery-start");
                setError("");
              }}
            >
              Esqueci minha senha
            </button>
          )}
          {mode !== "password" && (
            <button
              className="link-button"
              onClick={() => {
                setMode("password");
                setError("");
              }}
            >
              Voltar ao login
            </button>
          )}
          <p className="security-note">
            <ShieldCheck size={16} /> MFA obrigatório e sessão protegida
          </p>
        </div>
      </section>
    </main>
  );
}
function Empty({ title, description, action, onAction = () => {} }) {
  return (
    <div className="empty">
      <div className="empty-icon">
        <Boxes size={22} />
      </div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action && (
        <button className="secondary" onClick={onAction}>
          <Plus size={16} />
          {action}
        </button>
      )}
    </div>
  );
}
function Header({ title, subtitle, action }) {
  return (
    <div className="pagehead">
      <div>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </div>
      {action}
    </div>
  );
}
function ProtocolsWorkspacePage() {
  const [data, setData] = useState([]), [q, setQ] = useState(""), [view, setView] = useState("kanban"), [open, setOpen] = useState(false), [selected, setSelected] = useState(null), [detailTab, setDetailTab] = useState("summary"), [comment, setComment] = useState(""), [form, setForm] = useState({ title: "", description: "", priority: "normal", operation_type: "", demand_type: "", client_code: "", customer_name: "", responsible_area: "", team_name: "", sla_due_at: "" }), [error, setError] = useState("");
  const load = () => api(`/protocols?all=1${q.trim() ? `&q=${encodeURIComponent(q.trim())}` : ""}`).then((r) => setData(r.data || [])).catch((e) => setError(e.message));
  useEffect(() => { document.title = "NEXO | Protocolos"; load(); }, []);
  const groups = [["new", "Novas demandas"], ["triage", "Em análise"], ["in_progress", "Em execução"], ["done", "Liberados"], ["blocked", "Bloqueados"], ["unfeasible", "Inviáveis"], ["cancelled", "Cancelados"]];
  const save = async (event) => { event.preventDefault(); try { await api("/protocols", { method: "POST", body: JSON.stringify(form) }); setOpen(false); setForm({ title: "", description: "", priority: "normal" }); load(); } catch (e) { setError(e.message); } };
  const card = (item) => <button className="ticket" key={item.id} type="button" onClick={() => { setDetailTab("summary"); api(`/protocols/${item.id}`).then((r) => setSelected(r.data)); }}><div><strong>{item.protocol_number}</strong><span>{item.title}</span></div><small>{item.city || "Cidade não informada"} · {item.regional || "Sem regional"} · {item.priority || "Prioridade não informada"}</small></button>;
  return <><div className="pagehead"><div><h1>Protocolos</h1><p>Demandas, responsáveis, comentários e SLA da operação.</p></div><div className="actions"><button className="btn primary" onClick={() => setOpen(true)}><Plus size={15}/>Novo protocolo</button><button className={`btn ${view === "kanban" ? "primary" : ""}`} onClick={() => setView("kanban")}>Kanban</button><button className={`btn ${view === "table" ? "primary" : ""}`} onClick={() => setView("table")}>Tabela</button><button className="btn" onClick={load}><RefreshCw size={15}/>Atualizar</button></div></div><div className="grid kpis"><PreviewMetric title="Total" value={data.length} desc="Protocolos carregados" icon={<ClipboardList/>} tone="blue"/><PreviewMetric title="Novos" value={data.filter((item) => ["new", "open"].includes(item.status)).length} desc="Aguardando triagem" icon={<ClockIcon/>} tone="amber"/><PreviewMetric title="Em execução" value={data.filter((item) => item.status === "in_progress").length} desc="Em acompanhamento" icon={<Activity/>} tone="green"/><PreviewMetric title="Alta prioridade" value={data.filter((item) => ["high", "urgent"].includes(item.priority)).length} desc="Requerem atenção" icon={<ShieldCheck/>} tone="rose"/></div><section className="card"><div className="filters"><div className="input-wrap"><Search size={15}/><input placeholder="Buscar protocolo, cliente ou O.S." value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && load()}/></div><button className="btn" onClick={() => { setQ(""); load(); }}>Limpar filtros</button></div></section>{error && <div className="notice warn">Não foi possível carregar os protocolos.</div>}{view === "kanban" ? <div className="board">{groups.map(([status, title]) => <section className="column" key={status}><div className="column-head"><h2>{title}</h2><span>{data.filter((item) => item.status === status || (status === "new" && item.status === "open")).length}</span></div><div className="column-body">{data.filter((item) => item.status === status || (status === "new" && item.status === "open")).map(card)}{!data.some((item) => item.status === status) && <div className="empty compact"><p>Nenhum protocolo nesta etapa.</p></div>}</div></section>)}</div> : <section className="card"><div className="table-wrap"><table><thead><tr><th>Protocolo</th><th>Regional</th><th>Situação</th><th>Prioridade</th><th>Atualizado</th></tr></thead><tbody>{data.map((item) => <tr className="clickable" key={item.id} onClick={() => api(`/protocols/${item.id}`).then((r) => setSelected(r.data))}><td><b className="os-id">{item.protocol_number}</b><small>{item.title}</small></td><td>{item.regional || "Sem regional"}</td><td>{item.status}</td><td>{item.priority}</td><td>{item.updated_at ? new Date(item.updated_at).toLocaleString("pt-BR") : "—"}</td></tr>)}</tbody></table></div></section>}{open && <Dialog title="Novo protocolo" subtitle="Registre a demanda e defina sua prioridade." onClose={() => setOpen(false)}><form className="form-grid" onSubmit={save}><label className="field span2"><span>Título</span><input autoFocus required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })}/></label><label className="field"><span>Prioridade</span><select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}><option value="low">Baixa</option><option value="normal">Normal</option><option value="high">Alta</option><option value="urgent">Urgente</option></select></label><label className="field span2"><span>Descrição</span><textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}/></label><div className="dialog-footer span2"><button className="btn" type="button" onClick={() => setOpen(false)}>Cancelar</button><button className="btn primary" type="submit"><Save size={15}/>Criar protocolo</button></div></form></Dialog>}{selected && <Dialog title={`Protocolo ${selected.protocol_number}`} subtitle={selected.title} onClose={() => setSelected(null)}><div className="modal-tabs"><button className="active">Resumo</button><button>Histórico</button><button>Comentários</button></div><div className="detail-grid"><DetailField label="Situação">{selected.status}</DetailField><DetailField label="Prioridade">{selected.priority}</DetailField><DetailField label="Regional">{selected.regional || "Não vinculada"}</DetailField><DetailField label="SLA">{selected.sla_due_at ? new Date(selected.sla_due_at).toLocaleString("pt-BR") : "Não definido"}</DetailField></div><div className="timeline">{selected.events?.map((event) => <div className="timeline-item" key={event.id}><b>{event.event_type}</b><small>{event.actor_name || "Sistema"} · {new Date(event.created_at).toLocaleString("pt-BR")}</small></div>)}</div></Dialog>}</>;
}
function ProjectsPage() {
  const [projects, setProjects] = useState([]), [q, setQ] = useState(""), [open, setOpen] = useState(false), [form, setForm] = useState({ name: "", description: "", status: "planning" }), [error, setError] = useState("");
  const load = () => api(`/projects${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`).then((r) => setProjects(r.data || [])).catch((e) => setError(e.message));
  useEffect(() => { document.title = "NEXO | Projetos"; load(); }, []);
  const save = async (event) => { event.preventDefault(); try { await api("/projects", { method: "POST", body: JSON.stringify(form) }); setOpen(false); setForm({ name: "", description: "", status: "planning" }); load(); } catch (e) { setError(e.message); } };
  return <><div className="pagehead"><div><h1>Projetos</h1><p>Planeje frentes de implantação e acompanhe avanços reais.</p></div><div className="actions"><button className="btn primary" onClick={() => setOpen(true)}><Plus size={15}/>Novo projeto</button><button className="btn" onClick={load}><RefreshCw size={15}/>Atualizar</button></div></div>{error && <div className="notice warn">Não foi possível carregar os projetos.</div>}<section className="card"><div className="filters"><div className="input-wrap"><Search size={15}/><input placeholder="Buscar por projeto ou descrição" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && load()}/></div><button className="btn" onClick={() => { setQ(""); load(); }}>Limpar filtros</button></div></section><div className="project-grid">{projects.map((project) => <article className="project-card" key={project.id}><div className="project-card-head"><div><span className="eyebrow">{project.id.slice(0, 8)}</span><h2>{project.name}</h2></div><span className={`tag ${project.status === "done" ? "green" : "blue"}`}>{project.status}</span></div><p>{project.description || "Sem descrição cadastrada."}</p><div className="project-meta"><span>{project.regional || "Sem regional"}</span><span>{project.owner || "Equipe não definida"}</span></div><div className="progress"><i style={{ width: `${project.progress || 0}%` }}/></div><div className="project-card-foot"><small>{project.activity_count || 0} atividades · {project.protocol_count || 0} protocolos</small><button className="btn" type="button">Ver projeto <ChevronRight size={14}/></button></div></article>)}{!projects.length && <section className="card"><Empty title="Nenhum projeto cadastrado" description="Crie o primeiro projeto para acompanhar marcos, atividades e protocolos vinculados." action="Novo projeto" onAction={() => setOpen(true)}/></section>}</div>{open && <Dialog title="Novo projeto" subtitle="Cadastre uma frente real de implantação." onClose={() => setOpen(false)}><form className="form-grid" onSubmit={save}><label className="field"><span>Nome do projeto</span><input autoFocus required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}/></label><label className="field"><span>Status</span><select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}><option value="planning">Planejamento</option><option value="in_progress">Em execução</option><option value="done">Concluído</option></select></label><label className="field span2"><span>Descrição</span><textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}/></label><div className="dialog-footer span2"><button className="btn" type="button" onClick={() => setOpen(false)}>Cancelar</button><button className="btn primary" type="submit"><Save size={15}/>Salvar projeto</button></div></form></Dialog>}</>;
}
function RequestsPage() {
  const [rows, setRows] = useState([]), [q, setQ] = useState(""), [open, setOpen] = useState(false), [form, setForm] = useState({ request_type: "Operacional", requester: "", city: "", priority: "normal", description: "" }), [error, setError] = useState("");
  const load = () => api(`/requests${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`).then((r) => setRows(r.data || [])).catch((e) => setError(e.message));
  useEffect(() => { document.title = "NEXO | Solicitações"; load(); }, []);
  const save = async (event) => { event.preventDefault(); try { await api("/requests", { method: "POST", body: JSON.stringify(form) }); setOpen(false); load(); } catch (e) { setError(e.message); } };
  return <><div className="pagehead"><div><h1>Solicitações</h1><p>Organize demandas, responsáveis, prazos e evidências.</p></div><div className="actions"><button className="btn primary" onClick={() => setOpen(true)}><Plus size={15}/>Nova solicitação</button><button className="btn" onClick={load}><RefreshCw size={15}/>Atualizar</button></div></div><div className="grid kpis"><PreviewMetric title="Total" value={rows.length} desc="Solicitações carregadas" icon={<ClipboardList/>} tone="blue"/><PreviewMetric title="Em aberto" value={rows.filter((row) => row.status === "open").length} desc="Aguardando tratativa" icon={<ClockIcon/>} tone="amber"/><PreviewMetric title="Alta prioridade" value={rows.filter((row) => ["high", "urgent"].includes(row.priority)).length} desc="Requerem atenção" icon={<ShieldCheck/>} tone="rose"/><PreviewMetric title="Com prazo" value={rows.filter((row) => row.due_at).length} desc="Prazos definidos" icon={<CheckCircle2/>} tone="green"/></div><section className="card"><div className="filters"><div className="input-wrap"><Search size={15}/><input placeholder="Buscar por solicitação, cidade ou solicitante" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && load()}/></div><button className="btn" onClick={() => { setQ(""); load(); }}>Limpar filtros</button></div><div className="table-wrap"><table><thead><tr><th>Solicitação</th><th>Solicitante</th><th>Regional / cidade</th><th>Prioridade</th><th>Status</th><th>Prazo</th></tr></thead><tbody>{rows.map((row) => <tr key={row.id}><td><b className="os-id">{row.request_number}</b><small>{row.request_type}</small></td><td>{row.requester}</td><td><b>{row.regional || "Sem regional"}</b><small>{row.city || "Cidade não informada"}</small></td><td><span className={`tag ${["high", "urgent"].includes(row.priority) ? "rose" : "blue"}`}>{row.priority}</span></td><td>{row.status}</td><td>{row.due_at ? new Date(row.due_at).toLocaleDateString("pt-BR") : "—"}</td></tr>)}{!rows.length && <tr><td colSpan="6"><Empty title="Nenhuma solicitação encontrada" description="As solicitações reais aparecerão após o cadastro ou sincronização."/></td></tr>}</tbody></table></div></section>{open && <Dialog title="Nova solicitação" subtitle="Registre a demanda com contexto suficiente para a tratativa." onClose={() => setOpen(false)}><form className="form-grid" onSubmit={save}><label className="field"><span>Tipo</span><input required value={form.request_type} onChange={(e) => setForm({ ...form, request_type: e.target.value })}/></label><label className="field"><span>Solicitante</span><input value={form.requester} onChange={(e) => setForm({ ...form, requester: e.target.value })}/></label><label className="field"><span>Cidade</span><input value={form.city} onChange={(e) => setForm({ ...form, city: e.target.value })}/></label><label className="field"><span>Prioridade</span><select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })}><option value="normal">Normal</option><option value="high">Alta</option><option value="urgent">Urgente</option></select></label><label className="field span2"><span>Descrição</span><textarea required value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })}/></label><div className="dialog-footer span2"><button className="btn" type="button" onClick={() => setOpen(false)}>Cancelar</button><button className="btn primary" type="submit"><Save size={15}/>Criar solicitação</button></div></form></Dialog>}</>;
}
function CommunicationPage() {
  const [rows, setRows] = useState([]), [tab, setTab] = useState("all"), [error, setError] = useState(""), [open, setOpen] = useState(false), [form, setForm] = useState({ subject: "", body: "", status: "waiting", due_at: "" });
  useEffect(() => { document.title = "NEXO | Comunicação"; api("/communications").then((r) => setRows(r.data || [])).catch((e) => setError(e.message)); }, []);
  const load = () => api("/communications").then((r) => setRows(r.data || [])).catch((e) => setError(e.message));
  const save = async (event) => { event.preventDefault(); try { await api("/communications", { method: "POST", body: JSON.stringify(form) }); setOpen(false); setForm({ subject: "", body: "", status: "waiting", due_at: "" }); load(); } catch (e) { setError(e.message); } };
  const filtered = rows.filter((row) => tab === "all" || row.status === tab);
  return <><div className="pagehead"><div><h1>Comunicação</h1><p>Centralize conversas vinculadas a protocolos e prazos.</p></div><button className="btn primary" onClick={() => setOpen(true)}><Plus size={15}/>Nova comunicação</button></div><div className="grid kpis"><PreviewMetric title="Caixa de entrada" value={rows.filter((row) => row.direction === "received").length} desc="Mensagens recebidas" icon={<Bell/>} tone="blue"/><PreviewMetric title="Aguardando retorno" value={rows.filter((row) => row.status === "waiting").length} desc="Em acompanhamento" icon={<ClockIcon/>} tone="amber"/><PreviewMetric title="Respondidas" value={rows.filter((row) => row.status === "answered").length} desc="Tratadas pela equipe" icon={<CheckCircle2/>} tone="green"/><PreviewMetric title="Com prazo" value={rows.filter((row) => row.due_at).length} desc="Prazo de resposta" icon={<ShieldCheck/>} tone="rose"/></div>{error && <div className="notice warn">A comunicação ainda não possui registros acessíveis.</div>}<section className="card"><div className="tabs">{[["all","Todas"],["waiting","Aguardando retorno"],["answered","Respondidas"]].map(([value,label]) => <button className={`tab ${tab === value ? "active" : ""}`} key={value} onClick={() => setTab(value)}>{label}</button>)}</div><div className="table-wrap"><table><thead><tr><th>Assunto</th><th>Protocolo</th><th>Responsável</th><th>Prazo</th><th>Status</th></tr></thead><tbody>{filtered.map((row) => <tr key={row.id}><td><b>{row.subject}</b><small>{row.body}</small></td><td>{row.protocol_number || "—"}</td><td>{row.responsible || "Não definido"}</td><td>{row.due_at ? new Date(row.due_at).toLocaleString("pt-BR") : "—"}</td><td><span className="tag blue">{row.status}</span></td></tr>)}{!filtered.length && <tr><td colSpan="5"><Empty title="Nenhuma comunicação" description="As conversas vinculadas aparecerão nesta central."/></td></tr>}</tbody></table></div></section>{open && <Dialog title="Nova comunicação" subtitle="Registre uma comunicação interna sem disparar mensagem externa." onClose={() => setOpen(false)}><form className="form-grid" onSubmit={save}><label className="field span2"><span>Assunto</span><input required value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })}/></label><label className="field span2"><span>Mensagem</span><textarea required value={form.body} onChange={(e) => setForm({ ...form, body: e.target.value })}/></label><label className="field"><span>Situação</span><select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })}><option value="waiting">Aguardando retorno</option><option value="answered">Respondida</option></select></label><label className="field"><span>Prazo</span><input type="datetime-local" value={form.due_at} onChange={(e) => setForm({ ...form, due_at: e.target.value })}/></label><div className="dialog-footer span2"><button className="btn" type="button" onClick={() => setOpen(false)}>Cancelar</button><button className="btn primary" type="submit"><Save size={15}/>Salvar comunicação</button></div></form></Dialog>}</>;
}
function ActivitiesPage() {
  const [rows, setRows] = useState([]), [q, setQ] = useState("");
  const load = () => api(`/activities${q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ""}`).then((r) => setRows(r.data || [])).catch(() => setRows([]));
  useEffect(() => { document.title = "NEXO | Atividades"; load(); }, []);
  return <><div className="pagehead"><div><h1>Atividades</h1><p>Gestão de entregas, responsáveis, prazos e evidências.</p></div><div className="actions"><button className="btn primary"><Plus size={15}/>Nova atividade</button><button className="btn" onClick={load}><RefreshCw size={15}/>Atualizar</button></div></div><section className="card"><div className="filters"><div className="input-wrap"><Search size={15}/><input placeholder="Buscar atividade ou projeto" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && load()}/></div></div><div className="activity-list">{rows.map((row) => <div className="activity-row" key={row.id}><div className="activity-marker"/><div className="activity-content"><b>{row.title}</b><span>{row.project || "Sem projeto"} · {row.responsible || "Responsável não definido"}</span><small>Prazo: {row.due_at ? new Date(row.due_at).toLocaleDateString("pt-BR") : "não definido"}</small></div><span className="tag blue">{row.status}</span></div>)}{!rows.length && <Empty title="Nenhuma atividade cadastrada" description="As atividades reais aparecerão quando vinculadas a projetos."/>}</div></section></>;
}
function QualityPage() { return <PreviewQualityPage/>; }
function PreviewQualityPage() { const [data,setData]=useState(null); useEffect(()=>{document.title="NEXO | Qualidade e SLA";api("/operations/summary?from=2024-01-01").then(r=>setData(r.data)).catch(()=>{});},[]); const t=data?.totals||{}, reasons=data?.byCloseReason||[]; return <><div className="pagehead"><div><h1>Qualidade e SLA</h1><p>Monitore conclusão, alertas e causas de impedimento.</p></div><button className="btn primary"><RefreshCw size={15}/>Atualizar</button></div><div className="grid kpis"><PreviewMetric title="Cumprimento de conclusão" value={t.total_count ? `${Math.round((Number(t.successful_count||0)/Number(t.total_count))*100)}%` : "—"} desc="Ordens concluídas" icon={<CheckCircle2/>} tone="green"/><PreviewMetric title="SLA vencido" value={t.alerts_count ?? "—"} desc="Motivos para validação" icon={<ShieldCheck/>} tone="rose"/><PreviewMetric title="Backlog" value={t.open_count ?? "—"} desc="Ordens em aberto" icon={<ClockIcon/>} tone="amber"/><PreviewMetric title="Ordens avaliadas" value={t.total_count ?? "—"} desc="Histórico consolidado" icon={<ClipboardList/>} tone="blue"/></div><div className="grid dashboard-row"><section className="card"><div className="card-head"><div><h2>Pareto de impedimentos</h2><p>Principais motivos de alerta</p></div></div><div className="chart-body preview-bars">{reasons.filter(r=>!String(r.close_reason||"").toLowerCase().includes("conclu")).slice(0,8).map(r=><div className="bar-row" key={r.close_reason}><span>{r.close_reason}</span><div className="progress"><i style={{width:`${Math.max(3,Number(r.total||0)/Math.max(1,...reasons.map(x=>Number(x.total||0)))*100)}%`,background:"#c98331"}}/></div><b>{formatNumber(r.total)}</b></div>)}{!reasons.length&&<Empty title="Sem causas consolidadas" description="Os motivos aparecerão após a sincronização."/>}</div></section><section className="card"><div className="card-head"><div><h2>Desempenho por regional</h2><p>Volume do histórico sincronizado</p></div></div><div className="chart-body preview-bars">{(data?.byRegional||[]).slice(0,8).map(r=><div className="bar-row" key={r.regional}><span>{r.regional}</span><div className="progress"><i style={{width:`${Math.max(3,Number(r.total||0)/Math.max(1,...(data?.byRegional||[]).map(x=>Number(x.total||0)))*100)}%`}}/></div><b>{formatNumber(r.total)}</b></div>)}{!data?.byRegional?.length&&<Empty title="Sem regionais avaliadas" description="Aguarde os dados da integração."/>}</div></section></div></>; }
function CapacityPage() { const [rows,setRows]=useState([]); useEffect(()=>{document.title="NEXO | Capacidade";api("/operations/summary?from=2024-01-01").then(r=>setRows(r.data?.byRegional||[])).catch(()=>{});},[]); return <><div className="pagehead"><div><h1>Capacidade</h1><p>Compare demandas, oportunidades e distribuição regional.</p></div><button className="btn primary"><RefreshCw size={15}/>Atualizar</button></div><div className="grid kpis"><PreviewMetric title="Regionais avaliadas" value={rows.length} desc="Com ordens no histórico" icon={<Network/>} tone="blue"/><PreviewMetric title="Maior demanda" value={rows[0]?.total ?? "—"} desc={rows[0]?.regional || "Sem dados"} icon={<BarChart3/>} tone="amber"/><PreviewMetric title="Oportunidades" value="—" desc="Aguardando regra de capacidade" icon={<Plus/>} tone="green"/><PreviewMetric title="Saturações" value="—" desc="Aguardando integração de capacidade" icon={<ShieldCheck/>} tone="rose"/></div><section className="card"><div className="card-head"><div><h2>Distribuição regional</h2><p>Ordens importadas por regional</p></div></div><div className="chart-body preview-bars">{rows.map(r=><div className="bar-row" key={r.regional}><span>{r.regional}</span><div className="progress"><i style={{width:`${Math.max(3,Number(r.total||0)/Math.max(1,...rows.map(x=>Number(x.total||0)))*100)}%`}}/></div><b>{formatNumber(r.total)}</b></div>)}{!rows.length&&<Empty title="Sem dados de capacidade" description="A capacidade será apresentada quando a fonte operacional estiver configurada."/>}</div></section></>; }
function ReportsPage() { const [from,setFrom]=useState("2024-01-01"),[to,setTo]=useState(new Date().toISOString().slice(0,10)),[rows,setRows]=useState([]),[busy,setBusy]=useState(false); const load=()=>{setBusy(true);api(`/operations/orders?from=${from}&to=${to}T23:59:59.999Z`).then(r=>setRows(r.data||[])).finally(()=>setBusy(false));}; const exportCsv=()=>{const head=["Ordem","Cliente","Cidade","Regional","Situação","Motivo","Encerramento"];const csv=[head,...rows.map(r=>[r.external_id,r.customer_name,r.city,r.regional,r.status,r.close_reason,r.completed_at])].map(row=>row.map(v=>`"${String(v??"").replaceAll('"','""')}"`).join(';')).join('\n');const a=document.createElement('a');a.href=`data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`;a.download='relatorio-nexo.csv';a.click();}; useEffect(()=>{document.title="NEXO | Relatórios";load();},[]); return <><div className="pagehead"><div><h1>Relatórios</h1><p>Gere consultas operacionais com período e filtros consistentes.</p></div><div className="actions"><button className="btn" onClick={exportCsv}><ClipboardList size={15}/>Exportar CSV</button><button className="btn primary" onClick={load}><RefreshCw size={15}/>Atualizar</button></div></div><section className="card"><div className="form-grid"><label className="field"><span>Data inicial</span><input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label className="field"><span>Data final</span><input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label></div><div className="dialog-footer"><button className="btn primary" onClick={load} disabled={busy}>Aplicar período</button></div></section><div className="grid kpis"><PreviewMetric title="Registros" value={rows.length} desc="Resultado carregado" icon={<ClipboardList/>} tone="blue"/><PreviewMetric title="Finalizadas" value={rows.filter(r=>r.status==='done').length} desc="No período" icon={<CheckCircle2/>} tone="green"/><PreviewMetric title="Em aberto" value={rows.filter(r=>r.status==='open').length} desc="No período" icon={<ClockIcon/>} tone="amber"/><PreviewMetric title="Motivos" value={new Set(rows.map(r=>r.close_reason).filter(Boolean)).size} desc="Classificações encontradas" icon={<ShieldCheck/>} tone="rose"/></div><section className="card"><div className="table-wrap"><table><thead><tr><th>Ordem</th><th>Cliente</th><th>Cidade / regional</th><th>Situação</th><th>Motivo</th></tr></thead><tbody>{rows.slice(0,100).map(r=><tr key={r.id}><td><b className="os-id">{r.external_id}</b></td><td>{r.customer_name}</td><td><b>{r.city}</b><small>{r.regional}</small></td><td>{r.status}</td><td>{r.close_reason||"—"}</td></tr>)}{!rows.length&&<tr><td colSpan="5"><Empty title="Nenhum dado no período" description="Ajuste o intervalo e atualize o relatório."/></td></tr>}</tbody></table></div></section></>; }
function AccountPage({ user, onUpdated }) {
  const [name, setName] = useState(user.display_name || ""), [busy, setBusy] = useState(false), [saved, setSaved] = useState(false), [error, setError] = useState("");
  const save = async (event) => { event.preventDefault(); setBusy(true); setError(""); try { const result = await api("/auth/me", { method: "PATCH", body: JSON.stringify({ display_name: name }) }); onUpdated?.(result.user); setSaved(true); } catch (e) { setError(e.message); } finally { setBusy(false); } };
  return <><div className="pagehead"><div><h1>Minha conta</h1><p>Atualize seus dados pessoais e consulte o nível de acesso.</p></div></div><div className="grid dashboard-row"><section className="card pad"><div className="section-title"><h2>Dados da conta</h2><span className="tag green">Ativa</span></div><form className="form-grid" onSubmit={save}><label className="field span2"><span>Nome completo</span><input value={name} onChange={(e) => setName(e.target.value)} required /></label><label className="field span2"><span>E-mail de acesso</span><input value={user.email} readOnly /></label><div className="dialog-footer span2"><button className="btn primary" disabled={busy} type="submit">{busy ? "Salvando..." : "Salvar alterações"}</button></div>{saved && <div className="notice">Dados atualizados.</div>}{error && <div className="notice warn">Não foi possível atualizar seus dados.</div>}</form></section><section className="card pad"><div className="section-title"><h2>Segurança</h2><ShieldCheck size={18}/></div><div className="detail-grid"><DetailField label="Perfil">{user.role_name || (user.is_super_admin ? "Administrador" : "Operação")}</DetailField><DetailField label="MFA">Protegido pelo Authenticator</DetailField><DetailField label="Escopo">{user.is_super_admin ? "Todas as regionais" : "Regionais autorizadas"}</DetailField></div><p className="muted">A troca de senha e o recadastro do Authenticator ficam disponíveis no fluxo de segurança da conta.</p></section></div></>;
}
function NotFoundPage() { return <section className="card"><Empty title="Módulo não encontrado" description="A rota solicitada não está disponível neste ambiente."/></section>; }
function DesignSystemPage() { useEffect(() => { document.title = "NEXO | Design system"; }, []); return <><div className="pagehead"><div><h1>Design system</h1><p>Componentes oficiais utilizados pelo NEXO 2.0.</p></div></div><div className="grid dashboard-row"><section className="card"><div className="card-head"><h2>Paleta e estados</h2></div><div className="swatches"><span className="swatch teal">Turquesa</span><span className="swatch navy">Azul-marinho</span><span className="swatch amber">Atenção</span><span className="swatch rose">Alerta</span></div><div className="actions"><button className="btn">Secundário</button><button className="btn primary">Primário</button><span className="tag green">Concluída</span><span className="tag amber">Pendente</span><span className="tag rose">Alerta</span></div></section><section className="card"><div className="card-head"><h2>Estados</h2></div><Empty title="Estado vazio" description="Componentes sem dados mantêm contexto e ação clara."/></section></div><section className="card"><div className="card-head"><h2>Formulário e tabela</h2></div><div className="form-grid"><label className="field"><span>Campo de exemplo</span><input placeholder="Digite uma informação"/></label><label className="field"><span>Situação</span><select><option>Selecionar</option></select></label></div><div className="table-wrap"><table><thead><tr><th>Componente</th><th>Uso</th><th>Estado</th></tr></thead><tbody><tr><td>Modal compartilhado</td><td>Criação, edição e consulta</td><td><span className="tag green">Ativo</span></td></tr><tr><td>Drawer</td><td>Notificações</td><td><span className="tag green">Ativo</span></td></tr></tbody></table></div></section></>; }
function GlobalSearch({ onNavigate }) {
  const [open, setOpen] = useState(false), [q, setQ] = useState(""), [records, setRecords] = useState([]), [searching, setSearching] = useState(false);
  const entries = [...nav, ...admin].map(([label, Icon, id]) => ({ label, Icon, id }));
  const results = entries.filter((item) => item.label.toLowerCase().includes(q.trim().toLowerCase()));
  useEffect(() => {
    if (!open || q.trim().length < 2) { setRecords([]); return undefined; }
    const timer = setTimeout(async () => {
      setSearching(true);
      const term = encodeURIComponent(q.trim());
      const calls = [
        api(`/service-orders?q=${term}&limit=5`).then((r) => (r.data || []).map((x) => ({ label: `${x.external_id} · ${x.customer_name || "Cliente"}`, sub: "Ordem de serviço", id: "service-orders-installation", filters: { q: x.external_id } }))),
        api(`/protocols?q=${term}&limit=5`).then((r) => (r.data || []).map((x) => ({ label: `${x.protocol_number} · ${x.title}`, sub: "Protocolo", id: "protocols" }))),
        api(`/projects?q=${term}`).then((r) => (r.data || []).slice(0, 5).map((x) => ({ label: x.name, sub: "Projeto", id: "projects" }))),
        api(`/requests?q=${term}`).then((r) => (r.data || []).slice(0, 5).map((x) => ({ label: `${x.request_number} · ${x.requester || "Solicitação"}`, sub: "Solicitação", id: "requests" }))),
      ];
      const found = await Promise.allSettled(calls);
      setRecords(found.flatMap((item) => item.status === "fulfilled" ? item.value : []));
      setSearching(false);
    }, 250);
    return () => clearTimeout(timer);
  }, [open, q]);
  useEffect(() => {
    const handler = (event) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "k") { event.preventDefault(); setOpen(true); }
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, []);
  return <>
    <button className="search-trigger global-search" type="button" onClick={() => setOpen(true)}><Search size={16}/><span>Buscar no NEXO...</span><kbd>Ctrl K</kbd></button>
    {open && <Dialog title="Buscar no NEXO" subtitle="Pesquise módulos e registros autorizados." onClose={() => setOpen(false)} small><div className="input-wrap"><Search size={15}/><input autoFocus value={q} onChange={(event) => setQ(event.target.value)} placeholder="Pesquisar módulos, ordens, clientes ou protocolos"/></div><div className="search-results">{q.trim().length < 2 && results.map(({ label, Icon, id }) => <button key={id} type="button" onClick={() => { onNavigate(id); setOpen(false); }}><Icon size={17}/><span>{label}</span><ChevronRight size={15}/></button>)}{q.trim().length >= 2 && searching && <div className="empty compact"><p>Buscando registros...</p></div>}{q.trim().length >= 2 && !searching && records.map((item, index) => <button key={`${item.id}-${item.label}-${index}`} type="button" onClick={() => { if (item.filters) localStorage.setItem("nexo-order-filters", JSON.stringify(item.filters)); onNavigate(item.id); setOpen(false); }}><Search size={17}/><span><b>{item.label}</b><small>{item.sub}</small></span><ChevronRight size={15}/></button>)}{q.trim().length >= 2 && !searching && !records.length && <div className="empty compact"><p>Nenhum registro encontrado.</p></div>}</div></Dialog>}
  </>;
}
function ProfileMenu({ user, onNavigate, onLogout }) {
  const [open, setOpen] = useState(false);
  const initials = (user.display_name || "NX").split(/\s+/).slice(0, 2).map((item) => item[0]).join("").toUpperCase();
  useEffect(() => {
    if (!open) return undefined;
    const close = (event) => { if (!event.target.closest?.(".profile-wrap") || event.key === "Escape") setOpen(false); };
    document.addEventListener("mousedown", close);
    document.addEventListener("keydown", close);
    return () => { document.removeEventListener("mousedown", close); document.removeEventListener("keydown", close); };
  }, [open]);
  return <div className="profile-wrap"><button className="profile profile-trigger" type="button" onClick={() => setOpen(!open)}><div className="avatar">{initials}</div><div><strong>{user.display_name}</strong><small>{user.role_name || (user.is_super_admin ? "Administrador" : "Operação")}</small></div><span>⌄</span></button>{open && <div className="profile-menu"><div className="profile-menu-head"><b>{user.display_name}</b><small>{user.email}</small></div><button type="button" onClick={() => { onNavigate("account"); setOpen(false); }}><Users size={16}/>Minha conta</button><button type="button" onClick={() => { onNavigate("settings"); setOpen(false); }}><ShieldCheck size={16}/>Segurança da conta</button><button type="button" onClick={onLogout}><LogOut size={16}/>Sair</button></div>}</div>;
}
function NotificationDrawer({ user }) {
  const [open, setOpen] = useState(false), [items, setItems] = useState([]), [error, setError] = useState(""), [loading, setLoading] = useState(false);
  const load = () => { setLoading(true); setError(""); api("/notifications").then((r) => setItems(r.data || [])).catch((e) => setError(e.message)).finally(() => setLoading(false)); };
  useEffect(() => { load(); }, []);
  useEffect(() => { if (open) load(); }, [open]);
  const unread = items.filter((item) => !item.read_at).length;
  return <><button className="icon-btn icon-button notification-button" type="button" aria-label="Notificações" onClick={() => setOpen(true)}><Bell size={18}/>{unread > 0 && <i>{unread}</i>}</button>{open && <div className="notification-backdrop" onMouseDown={(event) => event.target === event.currentTarget && setOpen(false)}><aside className="notification-drawer"><div className="drawer-head"><div><h2>Notificações</h2><small>{unread ? `${unread} não lida(s)` : "Tudo em dia"}</small></div><button className="icon-btn" type="button" onClick={() => setOpen(false)} aria-label="Fechar"><X size={18}/></button></div><div className="drawer-actions"><button type="button" onClick={() => api("/notifications/read-all", { method: "POST" }).then(load)}>Marcar todas como lidas</button></div><div className="drawer-body">{loading && <div className="empty compact"><p>Carregando notificações...</p></div>}{error && <div className="notice warn">Não foi possível carregar notificações.</div>}{!loading && !items.length && <div className="empty"><div className="empty-icon"><Bell size={20}/></div><h3>Nenhuma notificação</h3><p>Novos avisos da operação aparecerão aqui.</p></div>}{items.map((item) => <button className={`notification-item ${item.read_at ? "read" : "unread"}`} key={item.id} type="button" onClick={() => api(`/notifications/${item.id}/read`, { method: "PATCH" }).then(load)}><span className="notification-dot"/><div><b>{item.title}</b><p>{item.body}</p><small>{new Date(item.created_at).toLocaleString("pt-BR")}</small></div></button>)}</div></aside></div>}</>;
}
function Modal({ title, onClose, children }) {
  return <Dialog title={title} onClose={onClose}>{children}</Dialog>;
}
function Metric({ label, value, tone }) {
  return (
    <div className={`metric ${tone}`}>
      <span>{label}</span>
      <strong>{value}</strong>
      <small>Atualização vinculada ao banco NEXO</small>
    </div>
  );
}
function DashboardLegacy() {
  const [data, setData] = useState(null),
    [error, setError] = useState("");
  const load = () =>
    api("/operations/summary?from=2024-01-01")
      .then((r) => setData(r.data))
      .catch((e) => setError(e.message));
  useEffect(() => {
    document.title = "NEXO | Visão geral";
    load();
  }, []);
  const totals = data?.totals || {},
    regions = data?.byRegional || [],
    cities = data?.byCity || [],
    reasons = data?.byCloseReason || [];
  const max = Math.max(1, ...regions.map((x) => Number(x.total || 0)));
  return (
    <>
      <Header
        title="Visão geral"
        subtitle="Ordens do HubSoft desde 2024, separadas por situação e motivo de fechamento."
        action={
          <button className="secondary" onClick={load}>
            <RefreshCw size={16} />
            Atualizar
          </button>
        }
      />
      <div className="hero-strip">
        <div>
          <span className="eyebrow">HUBSOFT · HISTÓRICO DESDE 2024</span>
          <h2>Instalações e mudanças de endereço.</h2>
          <p>
            Ordens abertas permanecem em tratativa; ordens encerradas são
            separadas pelo tipo de fechamento.
          </p>
        </div>
        <div className="hero-stat">
          <Activity size={20} />
          <strong>{totals.completed_count ?? "—"}</strong>
          <span>O.S. fechadas no período</span>
        </div>
      </div>
      <div className="metric-grid">
        <Metric
          label="O.S. carregadas"
          value={totals.total_count ?? "—"}
          tone="navy"
        />
        <Metric
          label="O.S. fechadas"
          value={totals.completed_count ?? "—"}
          tone="teal"
        />
        <Metric
          label="Alertas de fechamento"
          value={totals.alerts_count ?? "—"}
          tone="blue"
        />
        <Metric
          label="O.S. abertas"
          value={totals.open_count ?? "—"}
          tone="orange"
        />
      </div>
      {error && (
        <div className="alert warning">
          Não foi possível ler os indicadores. Verifique a sincronização
          HubSoft.
        </div>
      )}
      <section className="section-grid">
        <div className="panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">DISTRIBUIÇÃO</span>
              <h3>O.S. por regional</h3>
            </div>
            <span className="muted">Atualização automática a cada 30 min</span>
          </div>
          {regions.length ? (
            regions.map((r) => (
              <div className="chart-row" key={r.regional}>
                <div>
                  <strong>{r.regional}</strong>
                  <small>
                    {r.completed} fechadas · {r.alerts} alertas
                  </small>
                </div>
                <div className="chart-track">
                  <span
                    style={{
                      width: `${Math.max(4, Math.round((Number(r.total || 0) / max) * 100))}%`,
                    }}
                  />
                </div>
                <b>{r.total}</b>
              </div>
            ))
          ) : (
            <Empty
              title="Sem dados de regional"
              description="A associação cidade-regional será aplicada na sincronização."
            />
          )}
        </div>
        <div className="panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">FECHAMENTOS</span>
              <h3>Tipos de fechamento</h3>
            </div>
            <span className="muted">Somente O.S. fechadas</span>
          </div>
          {reasons.length ? (
            reasons.map((r) => (
              <div className="chart-row" key={r.close_reason}>
                <div>
                  <strong>{r.close_reason}</strong>
                  <small>
                    {r.installation} instalações · {r.address_change} mudanças
                  </small>
                </div>
                <b>{r.total}</b>
              </div>
            ))
          ) : (
            <Empty
              title="Nenhum fechamento registrado"
              description="Os motivos aparecem após a leitura das O.S. encerradas."
            />
          )}
        </div>
      </section>
      <section className="panel">
        <div className="panel-head">
          <div>
            <span className="eyebrow">RANKING</span>
            <h3>Principais cidades</h3>
          </div>
        </div>
        <div className="city-grid">
          {cities.slice(0, 10).map((c, i) => (
            <div className="city-card" key={`${c.city}-${c.regional}`}>
              <span>{String(i + 1).padStart(2, "0")}</span>
              <div>
                <strong>{c.city}</strong>
                <small>{c.regional}</small>
              </div>
              <b>{c.total}</b>
            </div>
          ))}
          {!cities.length && (
            <Empty
              title="Nenhuma cidade carregada"
              description="As cidades aparecem automaticamente a partir do HubSoft."
            />
          )}
        </div>
      </section>
    </>
  );
}
function RegionalsPage() {
  const [data, setData] = useState([]),
    [open, setOpen] = useState(false),
    [form, setForm] = useState({ name: "" });
  const load = () => api("/regionals").then((r) => setData(r.data));
  useEffect(() => {
    document.title = "NEXO | Regionais";
    load();
  }, []);
  async function save(e) {
    e.preventDefault();
    await api("/regionals", { method: "POST", body: JSON.stringify(form) });
    setOpen(false);
    setForm({ name: "" });
    load();
  }
  return (
    <>
      <Header
        title="Regionais"
        subtitle="Organize a cobertura operacional por regional."
        action={
          <button className="primary" onClick={() => setOpen(true)}>
            <Plus size={17} />
            Nova regional
          </button>
        }
      />
      <div className="panel table-panel">
        <div className="table-head">
          <strong>{data.length} regionais cadastradas</strong>
          <span>Escopo operacional do NEXO</span>
        </div>
        {data.map((r) => (
          <div className="table-row" key={r.id}>
            <div>
              <strong>{r.name}</strong>
              <small>
                {r.city_count} cidades · {r.responsible_count || 0} responsáveis
              </small>
            </div>
            <span className={r.active ? "status-pill success" : "status-pill"}>
              {r.active ? "Ativa" : "Inativa"}
            </span>
            <button className="icon-button">
              <Pencil size={16} />
            </button>
          </div>
        ))}
        {!data.length && (
          <Empty
            title="Nenhuma regional cadastrada"
            description="Cadastre a primeira regional para organizar cidades e escopos."
          />
        )}
      </div>
      {open && (
        <Modal title="Nova regional" onClose={() => setOpen(false)}>
          <form className="modal-form" onSubmit={save}>
            <label>
              Nome
              <input
                autoFocus
                value={form.name}
                onChange={(e) => setForm({ name: e.target.value })}
                required
              />
            </label>
            <button className="primary">
              <Save size={16} />
              Salvar regional
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}
function CitiesPage() {
  const [data, setData] = useState([]),
    [regionals, setRegionals] = useState([]),
    [open, setOpen] = useState(false),
    [form, setForm] = useState({ name: "", state_code: "", regional_id: "" });
  const load = () =>
    Promise.all([api("/cities"), api("/regionals")]).then(([c, r]) => {
      setData(c.data);
      setRegionals(r.data);
    });
  useEffect(() => {
    document.title = "NEXO | Cidades";
    load();
  }, []);
  async function save(e) {
    e.preventDefault();
    await api("/cities", { method: "POST", body: JSON.stringify(form) });
    setOpen(false);
    setForm({ name: "", state_code: "", regional_id: "" });
    load();
  }
  return (
    <>
      <Header
        title="Cidades"
        subtitle="Vincule cada cidade à regional responsável."
        action={
          <button className="primary" onClick={() => setOpen(true)}>
            <Plus size={17} />
            Nova cidade
          </button>
        }
      />
      <div className="panel table-panel">
        <div className="table-head">
          <strong>{data.length} cidades cadastradas</strong>
          <span>Escopo automático para O.S.</span>
        </div>
        {data.map((c) => (
          <div className="table-row" key={c.id}>
            <div>
              <strong>
                {c.name}
                {c.state_code && ` / ${c.state_code}`}
              </strong>
              <small>{c.regional || "Sem regional vinculada"}</small>
            </div>
            <span className={c.active ? "status-pill success" : "status-pill"}>
              {c.active ? "Ativa" : "Inativa"}
            </span>
            <button className="icon-button">
              <Pencil size={16} />
            </button>
          </div>
        ))}
        {!data.length && (
          <Empty
            title="Nenhuma cidade cadastrada"
            description="Cadastre cidades e associe-as às regionais para iniciar a distribuição."
          />
        )}
      </div>
      {open && (
        <Modal title="Nova cidade" onClose={() => setOpen(false)}>
          <form className="modal-form" onSubmit={save}>
            <label>
              Nome da cidade
              <input
                autoFocus
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </label>
            <label>
              UF
              <input
                maxLength="2"
                placeholder="MG"
                value={form.state_code}
                onChange={(e) =>
                  setForm({ ...form, state_code: e.target.value.toUpperCase() })
                }
              />
            </label>
            <label>
              Regional
              <select
                value={form.regional_id}
                onChange={(e) =>
                  setForm({ ...form, regional_id: e.target.value })
                }
              >
                <option value="">Sem regional</option>
                {regionals.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </label>
            <button className="primary">
              <Save size={16} />
              Salvar cidade
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}
function ServiceOrdersPage({ operation }) {
  const [data, setData] = useState([]),
    [page, setPage] = useState(1),
    [pages, setPages] = useState(1),
    [total, setTotal] = useState(0),
    [loading, setLoading] = useState(true),
    [selected, setSelected] = useState(null),
    [modalTab, setModalTab] = useState("Resumo"),
    [q, setQ] = useState(""),
    [status, setStatus] = useState("");
  const load = () => {
    setLoading(true);
    const params = new URLSearchParams({
      operation,
      page: String(page),
      limit: "25",
    });
    if (q.trim()) params.set("q", q.trim());
    if (status) params.set("status", status);
    api(`/service-orders?${params}`)
      .then((r) => {
        setData(r.data);
        setPages(r.pages);
        setTotal(r.total);
      })
      .finally(() => setLoading(false));
  };
  useEffect(() => {
    document.title = `NEXO | ${operation === "installation" ? "Ordens de instalação" : "Mudanças de endereço"}`;
    load();
  }, [operation, page, status]);
  function search(e) {
    e.preventDefault();
    if (page !== 1) setPage(1);
    else load();
  }
  const closed = data.filter(
    (x) => x.status === "done" || x.status === "completed",
  ).length;
  return (
    <>
      <Header
        title={
          operation === "installation"
            ? "Ordens de instalação"
            : "Mudanças de endereço"
        }
        subtitle="Consulte O.S. abertas, pendentes, aguardando agendamento e finalizadas."
        action={
          <button className="secondary" onClick={load}>
            <RefreshCw size={16} />
            Atualizar
          </button>
        }
      />
      <form className="toolbar-search" onSubmit={search}>
        <input
          placeholder="Buscar por número da O.S., código ou cliente"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Todas as situações</option>
          <option value="open">Abertas</option>
          <option value="done">Finalizadas</option>
        </select>
        <button className="primary">Buscar</button>
      </form>
      <div className="metric-grid">
        <Metric label="Total no histórico" value={total} tone="teal" />
        <Metric
          label="Abertas"
          value={
            status === "open"
              ? total
              : data.filter((x) => x.status === "open").length
          }
          tone="blue"
        />
        <Metric
          label="Finalizadas"
          value={status === "done" ? total : closed}
          tone="navy"
        />
      </div>
      <div className="panel table-panel">
        <div className="table-head">
          <strong>Ordens de serviço</strong>
          <span>
            {loading ? "Lendo dados..." : `Página ${page} de ${pages}`}
          </span>
        </div>
        {data.map((o) => (
          <button
            className="table-row table-row-button"
            key={o.id}
            onClick={() =>
              api(`/service-orders/${o.id}`).then((r) => setSelected(r.data))
            }
          >
            <div>
              <strong>
                O.S. #{o.external_id} ·{" "}
                {o.customer_name || "Cliente não informado"}
              </strong>
              <small>
                Cliente {o.client_code || "não informado"} ·{" "}
                {o.city || "Cidade não identificada"} ·{" "}
                {o.regional || "Sem regional"}
              </small>
            </div>
            <div>
              <span
                className={
                  o.status === "done" || o.status === "completed"
                    ? "status-pill success"
                    : "status-pill"
                }
              >
                {o.status_label || "Pendente"}
              </span>
              <small>
                {o.status === "done" || o.status === "completed"
                  ? o.close_reason || "Motivo não informado"
                  : "Em aberto"}
              </small>
            </div>
          </button>
        ))}
        {!loading && !data.length && (
          <Empty
            title="Nenhuma ordem encontrada"
            description="Ajuste os filtros ou aguarde a sincronização do HubSoft."
          />
        )}
        <div className="pagination">
          <button
            className="secondary"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            Anterior
          </button>
          <span>
            Página {page} de {pages}
          </span>
          <button
            className="secondary"
            disabled={page >= pages}
            onClick={() => setPage(page + 1)}
          >
            Próxima
          </button>
        </div>
      </div>
      {selected && (
        <Modal
          title={`O.S. ${selected.external_id}`}
          onClose={() => setSelected(null)}
        >
          <div className="detail-grid">
            <strong>Cliente</strong>
            <span>
              {selected.client_code || "—"} · {selected.customer_name || "—"}
            </span>
            <strong>Operação</strong>
            <span>
              {selected.operation === "installation"
                ? "Instalação"
                : "Mudança de endereço"}
            </span>
            <strong>Situação</strong>
            <span>{selected.status_label || "Pendente"}</span>
            <strong>Motivo de fechamento</strong>
            <span>{selected.close_reason || "Não finalizada"}</span>
            <strong>Cidade</strong>
            <span>{selected.city || "Não identificada"}</span>
            <strong>Regional</strong>
            <span>{selected.regional || "Não vinculada"}</span>
            <strong>Responsável</strong>
            <span>{selected.responsible_name || "Não informado"}</span>
            <strong>Cadastro</strong>
            <span>
              {selected.source_created_at
                ? new Date(selected.source_created_at).toLocaleString("pt-BR")
                : "—"}
            </span>
            <strong>Encerramento</strong>
            <span>
              {selected.source_closed_at
                ? new Date(selected.source_closed_at).toLocaleString("pt-BR")
                : "—"}
            </span>
          </div>
          <div className="evidence-section">
            <h4>Auditoria do Retiradas</h4>
            {selected.evidence?.length ? (
              selected.evidence.map((item, index) => (
                <div className="evidence-item" key={`${item.number}-${index}`}>
                  <strong>
                    {item.failed
                      ? "Auditoria com falha"
                      : "Evidência registrada"}
                  </strong>
                  <small>
                    {item.closed
                      ? new Date(item.closed).toLocaleString("pt-BR")
                      : "Data não informada"}{" "}
                    · {Number(item.evidence?.photos || 0)} foto(s) ·{" "}
                    {Number(item.evidence?.attachments || 0)} anexo(s)
                  </small>
                  <p>{item.evidence?.text || "Sem relato textual."}</p>
                </div>
              ))
            ) : (
              <p className="muted">
                Nenhuma evidência de auditoria encontrada para esta O.S.
              </p>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
function LegacyIntegrationsPage() {
  return null;
}
function UsersPage() {
  const [data, setData] = useState([]),
    [open, setOpen] = useState(false),
    [form, setForm] = useState({
      email: "",
      display_name: "",
      password: "",
      is_super_admin: false,
    });
  const load = () => api("/admin/users").then((r) => setData(r.data));
  useEffect(() => {
    document.title = "NEXO | Usuários";
    load();
  }, []);
  async function save(e) {
    e.preventDefault();
    await api("/admin/users", { method: "POST", body: JSON.stringify(form) });
    setOpen(false);
    setForm({
      email: "",
      display_name: "",
      password: "",
      is_super_admin: false,
    });
    load();
  }
  return (
    <>
      <Header
        title="Usuários e acesso"
        subtitle="Crie e mantenha as contas do ambiente dentro de Configurações."
        action={
          <button className="primary" onClick={() => setOpen(true)}>
            <UserPlus size={17} />
            Nova conta
          </button>
        }
      />
      <div className="panel table-panel">
        {data.map((u) => (
          <div className="table-row" key={u.id}>
            <div>
              <strong>{u.display_name}</strong>
              <small>{u.email}</small>
            </div>
            <span className={u.active ? "status-pill success" : "status-pill"}>
              {u.active ? "Ativo" : "Inativo"}
            </span>
            <span className="status-pill">
              {u.totp_enrolled_at ? "MFA ativo" : "MFA pendente"}
            </span>
          </div>
        ))}
      </div>
      {open && (
        <Modal title="Criar conta" onClose={() => setOpen(false)}>
          <form className="modal-form" onSubmit={save}>
            <label>
              Nome
              <input
                autoFocus
                value={form.display_name}
                onChange={(e) =>
                  setForm({ ...form, display_name: e.target.value })
                }
                required
              />
            </label>
            <label>
              E-mail
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
              />
            </label>
            <PasswordInput
              label="Senha inicial"
              value={form.password}
              onChange={(v) => setForm({ ...form, password: v })}
            />
            <label className="check-row">
              <input
                type="checkbox"
                checked={form.is_super_admin}
                onChange={(e) =>
                  setForm({ ...form, is_super_admin: e.target.checked })
                }
              />{" "}
              Administrador geral
            </label>
            <button className="primary">
              <Save size={16} />
              Criar conta
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}
function SettingsPage() {
  const [settings, setSettings] = useState({
      enabled: false,
      allowed_domain: "",
    }),
    [saved, setSaved] = useState(false);
  useEffect(() => {
    document.title = "NEXO | Configurações";
    api("/admin/security-settings")
      .then((r) => setSettings(r.googleLogin))
      .catch(() => {});
  }, []);
  async function save() {
    await api("/admin/security-settings", {
      method: "PUT",
      body: JSON.stringify(settings),
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }
  return (
    <>
      <Header
        title="Configurações"
        subtitle="Contas, autenticação e integrações do ambiente NEXO."
      />
      <div className="settings-grid">
        <section className="panel settings-card">
          <div>
            <span className="eyebrow">AUTENTICAÇÃO</span>
            <h3>Login com Google</h3>
            <p>
              Permite o login federado somente para o domínio corporativo
              informado.
            </p>
          </div>
          <label className="switch-row">
            <input
              type="checkbox"
              checked={settings.enabled}
              onChange={(e) =>
                setSettings({ ...settings, enabled: e.target.checked })
              }
            />
            <span>Autorizar login pelo Google</span>
          </label>
          <label>
            Domínio permitido
            <input
              placeholder="empresa.com.br"
              value={settings.allowed_domain}
              onChange={(e) =>
                setSettings({ ...settings, allowed_domain: e.target.value })
              }
            />
          </label>
          {saved && <div className="alert success">Configuração salva.</div>}
          <button className="primary" onClick={save}>
            Salvar configuração
          </button>
        </section>
        <section className="panel settings-card">
          <span className="eyebrow">GESTÃO</span>
          <h3>Contas e permissões</h3>
          <p>
            Crie, edite e desative contas pelo módulo Usuários e acesso. O
            Authenticator é obrigatório no primeiro login.
          </p>
          <button
            className="secondary"
            onClick={() =>
              window.dispatchEvent(
                new CustomEvent("nexo:navigate", { detail: "users" }),
              )
            }
          >
            <Users size={16} />
            Gerenciar contas
          </button>
        </section>
      </div>
    </>
  );
}
function ProtocolsPage() {
  const [data, setData] = useState([]),
    [page, setPage] = useState(1),
    [pages, setPages] = useState(1),
    [total, setTotal] = useState(0),
    [q, setQ] = useState(""),
    [status, setStatus] = useState(""),
    [priority, setPriority] = useState(""),
    [selected, setSelected] = useState(null),
    [loading, setLoading] = useState(false),
    [error, setError] = useState(""),
    [comment, setComment] = useState("");
  const load = () => {
    setLoading(true);
    const p = new URLSearchParams({ page: String(page), limit: "25" });
    if (q.trim()) p.set("q", q.trim());
    if (status) p.set("status", status);
    if (priority) p.set("priority", priority);
    api(`/protocols?${p}`)
      .then((r) => {
        setData(r.data);
        setPages(r.pages);
        setTotal(r.total);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  };
  useEffect(() => {
    document.title = "NEXO | Protocolos";
    load();
  }, [page, status, priority]);
  async function open(id) {
    setError("");
    try {
      const r = await api(`/protocols/${id}`);
      setSelected(r.data);
    } catch (e) {
      setError(e.message);
    }
  }
  async function changeStatus(next) {
    if (!selected) return;
    try {
      await api(`/protocols/${selected.id}/status`, {
        method: "PATCH",
        body: JSON.stringify({ status: next }),
      });
      await open(selected.id);
      load();
    } catch (e) {
      setError(e.message);
    }
  }
  async function addComment(e) {
    e.preventDefault();
    if (!selected || !comment.trim()) return;
    try {
      await api(`/protocols/${selected.id}/comments`, {
        method: "POST",
        body: JSON.stringify({ body: comment }),
      });
      setComment("");
      await open(selected.id);
    } catch (e) {
      setError(e.message);
    }
  }
  function search(e) {
    e.preventDefault();
    if (page !== 1) setPage(1);
    else load();
  }
  return (
    <>
      <Header
        title="Protocolos"
        subtitle="Fila única de tratativas, com origem na O.S., histórico e responsabilidade operacional."
        action={
          <button className="secondary" onClick={load}>
            <RefreshCw size={16} />
            Atualizar
          </button>
        }
      />
      <form className="toolbar-search" onSubmit={search}>
        <input
          placeholder="Buscar protocolo, O.S., cliente ou código"
          value={q}
          onChange={(e) => setQ(e.target.value)}
        />
        <select
          value={status}
          onChange={(e) => {
            setStatus(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Todos os status</option>
          <option value="new">Novo</option>
          <option value="triage">Triagem</option>
          <option value="analysis">Em análise</option>
          <option value="awaiting_regional">Aguardando regional</option>
          <option value="in_progress">Em andamento</option>
          <option value="homologation">Homologação</option>
          <option value="done">Concluído</option>
          <option value="cancelled">Cancelado</option>
        </select>
        <select
          value={priority}
          onChange={(e) => {
            setPriority(e.target.value);
            setPage(1);
          }}
        >
          <option value="">Todas as prioridades</option>
          <option value="urgent">Urgente</option>
          <option value="high">Alta</option>
          <option value="normal">Normal</option>
          <option value="low">Baixa</option>
        </select>
        <button className="primary">Buscar</button>
      </form>
      {error && (
        <div className="alert danger">Não foi possível concluir: {error}</div>
      )}
      <div className="metric-grid">
        <Metric label="Protocolos na fila" value={total} tone="navy" />
        <Metric label="Página atual" value={`${page}/${pages}`} tone="teal" />
        <Metric
          label="Atualização"
          value={loading ? "Lendo..." : "Pronta"}
          tone="blue"
        />
      </div>
      <div className="panel table-panel">
        <div className="table-head">
          <strong>Fila de tratativas</strong>
          <span>{loading ? "Consultando..." : `${total} registros`}</span>
        </div>
        {data.map((p) => (
          <button
            className="table-row table-row-button"
            key={p.id}
            onClick={() => open(p.id)}
          >
            <div>
              <strong>
                {p.protocol_number} · {p.title}
              </strong>
              <small>
                {p.service_order_number
                  ? `O.S. ${p.service_order_number} · `
                  : ""}
                {p.client_code || "Cliente não informado"} ·{" "}
                {p.customer_name || "Sem nome"} ·{" "}
                {p.city || "Cidade não identificada"}
              </small>
            </div>
            <div>
              <span
                className={`status-pill ${p.status === "done" ? "success" : ""}`}
              >
                {p.status}
              </span>
              <small>
                {p.priority} · {p.regional || "Sem regional"}
              </small>
            </div>
          </button>
        ))}
        {!loading && !data.length && (
          <Empty
            title="Nenhum protocolo encontrado"
            description="Ajuste a busca ou aguarde a sincronização das O.S. elegíveis."
          />
        )}
        <div className="pagination">
          <button
            className="secondary"
            disabled={page <= 1}
            onClick={() => setPage(page - 1)}
          >
            Anterior
          </button>
          <span>
            Página {page} de {pages}
          </span>
          <button
            className="secondary"
            disabled={page >= pages}
            onClick={() => setPage(page + 1)}
          >
            Próxima
          </button>
        </div>
      </div>
      {selected && (
        <Modal
          title={`${selected.protocol_number} · ${selected.title}`}
          onClose={() => setSelected(null)}
        >
          <div className="detail-grid">
            <strong>O.S. de origem</strong>
            <span>{selected.service_order_number || "Protocolo manual"}</span>
            <strong>Cliente</strong>
            <span>
              {selected.client_code || "—"} · {selected.customer_name || "—"}
            </span>
            <strong>Local</strong>
            <span>
              {selected.city || "Não identificada"} ·{" "}
              {selected.regional || "Sem regional"}
            </span>
            <strong>Motivo original</strong>
            <span>
              {selected.source_close_reason ||
                selected.service_order_close_reason ||
                "Não informado"}
            </span>
            <strong>Responsável</strong>
            <span>{selected.assigned_name || "Não atribuído"}</span>
            <strong>Criado em</strong>
            <span>
              {selected.created_at
                ? new Date(selected.created_at).toLocaleString("pt-BR")
                : "—"}
            </span>
          </div>
          <div className="modal-form">
            <label>
              Status
              <select
                value={selected.status}
                onChange={(e) => changeStatus(e.target.value)}
              >
                <option value="new">Novo</option>
                <option value="triage">Triagem</option>
                <option value="analysis">Em análise</option>
                <option value="awaiting_regional">Aguardando regional</option>
                <option value="awaiting_evidence">Aguardando evidência</option>
                <option value="awaiting_documentation">
                  Aguardando documentação
                </option>
                <option value="in_progress">Em andamento</option>
                <option value="homologation">Homologação</option>
                <option value="ready_for_reschedule">
                  Pronto para reagendar
                </option>
                <option value="installed_confirmed">
                  Instalação confirmada
                </option>
                <option value="unfeasible">Inviável</option>
                <option value="redirected">Redirecionado</option>
                <option value="blocked">Bloqueado</option>
                <option value="done">Concluído</option>
                <option value="cancelled">Cancelado</option>
              </select>
            </label>
          </div>
          <div className="evidence-section">
            <h4>Comentários e histórico</h4>
            <form className="modal-form" onSubmit={addComment}>
              <textarea
                placeholder="Registrar atualização da tratativa"
                value={comment}
                onChange={(e) => setComment(e.target.value)}
                rows="3"
              />
              <button className="primary" disabled={!comment.trim()}>
                <Save size={16} />
                Adicionar comentário
              </button>
            </form>
            {selected.comments?.map((c) => (
              <div className="evidence-item" key={c.id}>
                <strong>{c.author_name || "Usuário"}</strong>
                <small>{new Date(c.created_at).toLocaleString("pt-BR")}</small>
                <p>{c.body}</p>
              </div>
            ))}
            {selected.events?.map((ev) => (
              <div className="history-line" key={ev.id}>
                <strong>{ev.event_type}</strong>
                <span>
                  {ev.actor_name || "Sistema"} ·{" "}
                  {new Date(ev.created_at).toLocaleString("pt-BR")}
                </span>
              </div>
            ))}
          </div>
        </Modal>
      )}
    </>
  );
}
function App() {
  const [user, setUser] = useState(undefined),
    [current, setCurrent] = useState("dashboard"),
    [sidebarOpen, setSidebarOpen] = useState(false);
  const navigate = (id) => {
    setCurrent(id);
    setSidebarOpen(false);
  };
  useEffect(() => {
    api("/auth/me")
      .then((r) => setUser(r.user))
      .catch(() => setUser(null));
    const go = (e) => { setCurrent(e.detail); setSidebarOpen(false); };
    window.addEventListener("nexo:navigate", go);
    return () => window.removeEventListener("nexo:navigate", go);
  }, []);
  useEffect(() => {
    const close = (event) => event.key === "Escape" && setSidebarOpen(false);
    const previousOverflow = document.body.style.overflow;
    if (sidebarOpen) document.body.style.overflow = "hidden";
    window.addEventListener("keydown", close);
    return () => {
      window.removeEventListener("keydown", close);
      document.body.style.overflow = previousOverflow;
    };
  }, [sidebarOpen]);
  if (user === undefined)
    return (
      <div className="loading-screen">
        <RefreshCw className="spin" />
        Carregando NEXO...
      </div>
    );
  if (!user)
    return <Login done={() => api("/auth/me").then((r) => setUser(r.user))} />;
  const item = [...nav, ...admin].find((x) => x[2] === current) || nav[0];
  let content =
    current === "dashboard" ? (
      <PreviewDashboard />
    ) : current === "account" ? (
      <AccountPage user={user} onUpdated={setUser} />
    ) : current === "settings" ? (
      <SettingsPage />
    ) : current === "regionals" ? (
      <RegionalsPage />
    ) : current === "cities" ? (
      <CitiesPage />
    ) : current === "integrations" ? (
      <IntegrationsPage />
    ) : current === "users" ? (
      <UsersPage />
    ) : current === "protocols" ? (
      <ProtocolsPageV2 />
    ) : current === "service-orders-installation" ? (
      <PreviewServiceOrdersPage operation="installation" />
    ) : current === "service-orders-address" ? (
      <PreviewServiceOrdersPage operation="address_change" />
    ) : current === "projects" ? (
      <ProjectsPage />
    ) : current === "communication" ? (
      <CommunicationPageV3 />
    ) : current === "requests" ? (
      <RequestsPageV3 />
    ) : current === "activities" ? (
      <ActivitiesPage />
    ) : current === "quality" ? (
      <QualityPage />
    ) : current === "capacity" ? (
      <CapacityPage />
    ) : current === "reports" ? (
      <ReportsPage />
    ) : (
      <NotFoundPage />
    );
  return (
    <div className="app">
      {sidebarOpen && <button className="sidebar-backdrop" type="button" aria-label="Fechar menu" onClick={() => setSidebarOpen(false)} />}
      <aside id="sidebar" className={sidebarOpen ? "open" : ""}>
        <div className="brand">
          <img src="/nexo-logo.png" alt="NEXO" />
          <span>Gestão de implantação</span>
        </div>
        <div className="workspace">
          <div className="ws-icon">N</div>
          <div>
            <b>NEXO</b>
            <small>Operação de rede</small>
          </div>
          <span className="right">⌄</span>
        </div>
        <nav>
          <span className="nav-label">OPERAÇÃO</span>
          {nav.slice(0, 6).map(([l, I, id]) => (
            <button
              className={`nav-item ${current === id ? "active" : ""}`}
              key={id}
              onClick={() => navigate(id)}
            >
              <I size={17} />
              <span>{l}</span>
            </button>
          ))}
          <span className="nav-label">IMPLANTAÇÃO</span>
          {nav.slice(6).map(([l, I, id]) => (
            <button
              className={`nav-item ${current === id ? "active" : ""}`}
              key={id}
              onClick={() => navigate(id)}
            >
              <I size={17} />
              <span>{l}</span>
            </button>
          ))}
          <span className="nav-label">ADMINISTRAÇÃO</span>
          {admin.map(([l, I, id]) => (
            <button
              className={`nav-item ${current === id ? "active" : ""}`}
              key={id}
              onClick={() => navigate(id)}
            >
              <I size={17} />
              <span>{l}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <span className="dot" />
          <div>
            <b>HubSoft conectado</b>
            <small>Leitura em modo somente leitura</small>
          </div>
        </div>
      </aside>
      <div className="work">
        <header className="topbar">
          <button
             className="icon-btn mobile-toggle icon-button menu-toggle"
            onClick={() => setSidebarOpen(!sidebarOpen)}
            aria-label={sidebarOpen ? "Fechar menu" : "Abrir menu"}
          >
            {sidebarOpen ? <X size={19} /> : <Menu size={19} />}
          </button>
          <div className="crumb">
            NEXO <span>/</span> <b>{item[0]}</b>
          </div>
          <div className="top-actions">
            <GlobalSearch onNavigate={navigate} />
            <NotificationDrawer user={user} />
            <span className="topbar-divider" />
            <ProfileMenu user={user} onNavigate={navigate} onLogout={async () => { await api("/auth/logout", { method: "POST" }); setUser(null); }} />
          </div>
        </header>
        <main>{content}</main>
      </div>
    </div>
  );
}
/* Preview parity override: the order screen mirrors the preview tabs, filters and modal. */
function PreviewServiceOrdersPage({ operation }) {
  const [data, setData] = useState([]),
    [page, setPage] = useState(1),
    [pages, setPages] = useState(1),
    [total, setTotal] = useState(0),
    [counts, setCounts] = useState({ all: null, open: null, done: null, not_done: null }),
    [loading, setLoading] = useState(true),
    [error, setError] = useState(""),
    [selected, setSelected] = useState(null),
    [modalTab, setModalTab] = useState("Resumo"),
    [q, setQ] = useState(""),
    [status, setStatus] = useState(""),
    [regional, setRegional] = useState(""),
    [city, setCity] = useState(""),
    [origin, setOrigin] = useState(""),
    [reason, setReason] = useState(""),
    [from, setFrom] = useState(""),
    [to, setTo] = useState(""),
    [options, setOptions] = useState({ regionals: [], cities: [], reasons: [], origins: [] });
  const pageTitle =
    operation === "installation" ? "Ordens de instalação" : "Mudanças de endereço";
  const exportRows = async () => {
    const all = [];
    const first = new URLSearchParams({ operation, page: "1", limit: "100" });
    if (q.trim()) first.set("q", q.trim());
    if (status) first.set("status", status);
    if (regional) first.set("regional", regional);
    if (city) first.set("city", city);
    if (origin) first.set("origin", origin);
    if (reason) first.set("reason", reason);
    if (from) first.set("from", `${from}T00:00:00.000Z`);
    if (to) first.set("to", `${to}T23:59:59.999Z`);
    const firstPage = await api(`/service-orders?${first}`);
    all.push(...(firstPage.data || []));
    for (let current = 2; current <= (firstPage.pages || 1); current += 1) {
      first.set("page", String(current));
      const next = await api(`/service-orders?${first}`);
      all.push(...(next.data || []));
    }
    const headers = ["Ordem", "Cliente", "Cidade", "Regional", "Situação", "Cadastro", "Origem"];
    const csv = [
      headers,
      ...all.map((o) => [
        o.external_id,
        o.customer_name || "",
        o.city || "",
        o.regional || "",
        o.status_label || "",
        o.source_created_at ? new Date(o.source_created_at).toLocaleString("pt-BR") : "",
        o.source || "HubSoft",
      ]),
    ]
      .map((row) => row.map((value) => `"${String(value ?? "").replaceAll('"', '""')}"`).join(";"))
      .join("\n");
    const link = document.createElement("a");
    link.href = `data:text/csv;charset=utf-8,${encodeURIComponent(csv)}`;
    link.download = `${operation === "installation" ? "ordens-instalacao" : "mudancas-endereco"}.csv`;
    link.click();
  };
  const load = () => {
    setLoading(true);
    setError("");
    const p = new URLSearchParams({
      operation,
      page: String(page),
      limit: "25",
    });
    if (q.trim()) p.set("q", q.trim());
    if (status) p.set("status", status);
    if (regional) p.set("regional", regional);
    if (city) p.set("city", city);
    if (origin) p.set("origin", origin);
    if (reason) p.set("reason", reason);
    if (from) p.set("from", `${from}T00:00:00.000Z`);
    if (to) p.set("to", `${to}T23:59:59.999Z`);
    api(`/service-orders?${p}`)
      .then((r) => {
        setData(r.data || []);
        setPages(r.pages || 1);
        setTotal(r.total || 0);
        return Promise.all(
          ["", "open", "done", "not_done"].map((s) =>
            api(
              `/service-orders?operation=${operation}&status=${s}&limit=1`,
            ).then((x) => x.total || 0),
          ),
        );
      })
      .then(
        (v) =>
          v && setCounts({ all: v[0], open: v[1], done: v[2], not_done: v[3] }),
      )
      .catch((e) => {
        setData([]);
        setError(e.message || "Não foi possível consultar as ordens.");
      })
      .finally(() => setLoading(false));
  };
  useEffect(() => {
    document.title = `NEXO | ${pageTitle}`;
    api(`/service-orders/options?operation=${operation}`).then((r) => setOptions(r.data || options)).catch(() => {});
    try {
      const saved = JSON.parse(localStorage.getItem("nexo-order-filters") || "null");
      if (saved) {
        if (saved.q) setQ(saved.q);
        if (saved.status) setStatus(saved.status);
        if (saved.regional) setRegional(saved.regional);
        if (saved.city) setCity(saved.city);
        if (saved.reason) setReason(saved.reason);
        if (saved.from) setFrom(saved.from.slice(0, 10));
        if (saved.to) setTo(saved.to.slice(0, 10));
        localStorage.removeItem("nexo-order-filters");
      }
    } catch {}
    const timer = setTimeout(load, 280);
    return () => clearTimeout(timer);
  }, [operation, page, status, q, regional, city, origin, reason, from, to]);
  return (
    <>
      <div className="pagehead">
        <div>
          <h1>
             {pageTitle}
          </h1>
          <p>Consulta e acompanhamento das ordens de implantação.</p>
        </div>
        <div className="actions">
          <button className="btn" onClick={exportRows}>
            <ClipboardList size={15} />
            Exportar
          </button>
          <button className="btn primary" onClick={load}>
            <RefreshCw size={15} />
            Atualizar
          </button>
        </div>
      </div>
      <div className="grid kpis order-kpis">
        <PreviewMetric
          title="Total no histórico"
          value={counts.all ?? total ?? "—"}
          desc="Ordens importadas"
          icon={<ClipboardList />}
          tone="blue"
        />
        <PreviewMetric
          title="Em aberto"
          value={counts.open ?? "—"}
          desc="Ordens em acompanhamento"
          icon={<ClockIcon />}
          tone="amber"
        />
        <PreviewMetric
          title="Concluídas"
          value={counts.done ?? "—"}
          desc="Ordens finalizadas"
          icon={<CheckCircle2 />}
          tone="green"
        />
        <PreviewMetric
          title="Não concluídas"
          value={counts.not_done ?? "—"}
          desc="Encerradas sem conclusão"
          icon={<ShieldCheck />}
          tone="rose"
        />
      </div>
      {error && <div className="notice warn">Não foi possível carregar esta página. Verifique a conexão e tente novamente.</div>}
      <section className="card">
        <div className="tabs">
          {[
            ["", "Todas", counts.all],
            ["open", "Em aberto", counts.open],
            ["done", "Finalizadas", counts.done],
            ["not_done", "Não concluídas", counts.not_done],
          ].map(([v, l, c]) => (
            <button
              className={`tab ${status === v ? "active" : ""}`}
              key={v}
              onClick={() => {
                setStatus(v);
                setPage(1);
              }}
            >
              {l} ({c ?? "—"})
            </button>
          ))}
        </div>
        <div className="filters">
          <div className="input-wrap">
            <Search size={15} />
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Buscar por OS, cliente ou cidade"
              onKeyDown={(e) => e.key === "Enter" && load()}
            />
          </div>
          <select value={regional} onChange={(e) => { setRegional(e.target.value); setPage(1); }} aria-label="Filtrar por regional">
            <option value="">Todas as regionais</option>
            {options.regionals.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
          <select value={city} onChange={(e) => { setCity(e.target.value); setPage(1); }} aria-label="Filtrar por cidade">
            <option value="">Todas as cidades</option>
            {options.cities.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
          <select value={reason} onChange={(e) => { setReason(e.target.value); setPage(1); }} aria-label="Filtrar por motivo de fechamento">
            <option value="">Todos os motivos</option>
            {options.reasons.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
          <label className="field compact-field"><span>De</span><input type="date" value={from} onChange={(e) => { setFrom(e.target.value); setPage(1); }} /></label>
          <label className="field compact-field"><span>Até</span><input type="date" value={to} onChange={(e) => { setTo(e.target.value); setPage(1); }} /></label>
          <button className="btn" onClick={() => { setQ(""); setRegional(""); setCity(""); setOrigin(""); setReason(""); setFrom(""); setTo(""); setPage(1); }}>
            Limpar filtros
          </button>
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Ordem / Cliente</th>
                <th>Cidade e regional</th>
                <th>Situação</th>
                <th>Cadastro</th>
                <th>Origem</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.map((o) => (
                <tr
                  className="clickable"
                  key={o.id}
                  onClick={() =>
                    api(`/service-orders/${o.id}`).then((r) =>
                      setSelected(r.data),
                      setModalTab("Resumo"),
                    )
                  }
                >
                  <td>
                    <b className="os-id">{o.external_id}</b>
                    <small>{o.customer_name || "Cliente não informado"}</small>
                  </td>
                  <td>
                    <b>{o.city || "Cidade não identificada"}</b>
                    <small>{o.regional || "Sem regional"}</small>
                  </td>
                  <td>
                    <span
                      className={`tag ${["done", "completed"].includes(o.status) ? "green" : o.status === "open" ? "amber" : "blue"}`}
                    >
                      {o.status_label || "Pendente"}
                    </span>
                  </td>
                  <td>
                    {o.source_created_at
                      ? new Date(o.source_created_at).toLocaleDateString(
                          "pt-BR",
                        )
                      : "—"}
                    <small>
                      {o.source_created_at
                        ? new Date(o.source_created_at).toLocaleTimeString(
                            "pt-BR",
                            { hour: "2-digit", minute: "2-digit" },
                          )
                        : ""}
                    </small>
                  </td>
                  <td>{o.source || "HubSoft"}</td>
                  <td>
                    <ChevronRight size={16} />
                  </td>
                </tr>
              ))}
              {!loading && !data.length && (
                <tr>
                  <td colSpan="6">
                    <Empty
                      title="Nenhuma ordem encontrada"
                      description="Ajuste os filtros ou aguarde a sincronização."
                    />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="table-footer">
          <span>
            {loading
              ? "Consultando..."
              : `${total} registros · Página ${page} de ${pages}`}
          </span>
          <div className="pages">
            <button
              className="page-num"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              Anterior
            </button>
            <button
              className="page-num"
              disabled={page >= pages}
              onClick={() => setPage(page + 1)}
            >
              Próxima
            </button>
          </div>
        </div>
      </section>
      {selected && (
        <Modal
          title={`Ordem ${selected.external_id}`}
          onClose={() => setSelected(null)}
        >
          <div className="preview-modal-status">
            <span className={`tag ${orderStatusTone(selected.status)}`}>
              {selected.status_label || "Pendente"}
            </span>
          </div>
          <div className="preview-modal-tabs">
            {["Resumo", "Histórico", "Evidências"].map((tab) => (
              <button className={modalTab === tab ? "active" : ""} key={tab} onClick={() => setModalTab(tab)}>{tab}</button>
            ))}
          </div>
          {modalTab === "Resumo" && <div className="detail-grid">
            <DetailField label="Cliente">{selected.client_code || "—"} · {selected.customer_name || "—"}</DetailField>
            <DetailField label="Origem">{selected.source || "HubSoft"}</DetailField>
            <DetailField label="Regional">{selected.regional || "Não vinculada"}</DetailField>
            <DetailField label="Cidade">{selected.city || "Não identificada"}</DetailField>
            <DetailField label="Situação">{selected.status_label || "Pendente"}</DetailField>
            <DetailField label="Tipo de serviço">{operation === "installation" ? "Instalação" : "Mudança de endereço"}</DetailField>
            <DetailField label="Motivo de fechamento">{selected.close_reason || "Não finalizada"}</DetailField>
            <DetailField label="Cadastro">{selected.source_created_at ? new Date(selected.source_created_at).toLocaleString("pt-BR") : "—"}</DetailField>
          </div>}
          {modalTab === "Histórico" && <div className="timeline"><div className="timeline-item"><b>Ordem sincronizada</b><small>{selected.source_created_at ? new Date(selected.source_created_at).toLocaleString("pt-BR") : "Data não informada"} · HubSoft</small></div>{selected.source_closed_at && <div className="timeline-item"><b>Ordem encerrada</b><small>{new Date(selected.source_closed_at).toLocaleString("pt-BR")}</small></div>}</div>}
          {modalTab === "Evidências" && <div className="evidence-section"><h4>Evidências</h4>{selected.evidence?.length ? selected.evidence.map((item, i) => <div className="evidence-item" key={i}><strong>{item.failed ? "Auditoria com falha" : "Evidência registrada"}</strong><small>{item.closed ? new Date(item.closed).toLocaleString("pt-BR") : "Data não informada"}</small><p>{item.evidence?.text || "Sem relato textual."}</p></div>) : <p className="muted">Nenhuma evidência encontrada para esta ordem.</p>}</div>}
          <div className="dialog-footer"><button type="button" className="btn" onClick={() => navigator.clipboard?.writeText(selected.external_id || "")}><Copy size={15}/>Copiar número</button><button type="button" className="btn primary" onClick={() => setSelected(null)}>Fechar</button></div>
        </Modal>
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
if ("serviceWorker" in navigator)
  navigator.serviceWorker
    .register("/sw.js")
    .then((registration) => registration.update())
    .catch(() => {});
function AccountManager() {
  const [data, setData] = useState([]),
    [form, setForm] = useState(null),
    [editing, setEditing] = useState(false);
  const blank = {
    email: "",
    display_name: "",
    password: "",
    is_super_admin: false,
    active: true,
  };
  const load = () => api("/admin/users").then((r) => setData(r.data));
  useEffect(() => {
    load();
  }, []);
  async function save(e) {
    e.preventDefault();
    if (editing)
      await api(`/admin/users/${form.id}`, {
        method: "PUT",
        body: JSON.stringify(form),
      });
    else
      await api("/admin/users", { method: "POST", body: JSON.stringify(form) });
    setForm(null);
    load();
  }
  return (
    <section className="panel settings-card account-manager">
      <div className="table-head">
        <div>
          <span className="eyebrow">CONTAS E PERMISSÕES</span>
          <h3>Usuários do ambiente</h3>
        </div>
        <button
          className="secondary"
          onClick={() => {
            setForm(blank);
            setEditing(false);
          }}
        >
          <UserPlus size={15} />
          Nova conta
        </button>
      </div>
      <p>Crie, edite, desative e acompanhe o MFA das contas autorizadas.</p>
      {data.map((u) => (
        <div className="table-row" key={u.id}>
          <div>
            <strong>{u.display_name}</strong>
            <small>{u.email}</small>
          </div>
          <span className={u.active ? "status-pill success" : "status-pill"}>
            {u.active ? "Ativo" : "Inativo"}
          </span>
          <span className="status-pill">
            {u.totp_enrolled_at ? "MFA ativo" : "MFA pendente"}
          </span>
          <button
            className="icon-button"
            onClick={() => {
              setForm({ ...u, password: "" });
              setEditing(true);
            }}
          >
            <Pencil size={15} />
          </button>
        </div>
      ))}
      {form && (
        <Modal
          title={editing ? "Editar conta" : "Criar conta"}
          onClose={() => setForm(null)}
        >
          <form className="modal-form" onSubmit={save}>
            <label>
              Nome
              <input
                autoFocus
                value={form.display_name}
                onChange={(e) =>
                  setForm({ ...form, display_name: e.target.value })
                }
                required
              />
            </label>
            <label>
              E-mail
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                required
              />
            </label>
            <PasswordInput
              label={editing ? "Nova senha (opcional)" : "Senha inicial"}
              value={form.password}
              onChange={(v) => setForm({ ...form, password: v })}
            />
            <label className="check-row">
              <input
                type="checkbox"
                checked={Boolean(form.active)}
                onChange={(e) => setForm({ ...form, active: e.target.checked })}
              />{" "}
              Conta ativa
            </label>
            {!editing && (
              <label className="check-row">
                <input
                  type="checkbox"
                  checked={Boolean(form.is_super_admin)}
                  onChange={(e) =>
                    setForm({ ...form, is_super_admin: e.target.checked })
                  }
                />{" "}
                Administrador geral
              </label>
            )}
            <button className="primary">
              <Save size={16} />
              {editing ? "Salvar alterações" : "Criar conta"}
            </button>
          </form>
        </Modal>
      )}
    </section>
  );
}
function SettingsPageWithAccounts() {
  const [settings, setSettings] = useState({
      enabled: false,
      allowed_domain: "",
    }),
    [saved, setSaved] = useState(false);
  useEffect(() => {
    document.title = "NEXO | Configurações";
    api("/admin/security-settings")
      .then((r) => setSettings(r.googleLogin))
      .catch(() => {});
  }, []);
  async function save() {
    await api("/admin/security-settings", {
      method: "PUT",
      body: JSON.stringify(settings),
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }
  return (
    <>
      <Header
        title="Configurações"
        subtitle="Contas, autenticação e integrações do ambiente NEXO."
      />
      <div className="settings-grid">
        <section className="panel settings-card">
          <div>
            <span className="eyebrow">AUTENTICAÇÃO</span>
            <h3>Login com Google</h3>
            <p>
              Permite o login federado somente para o domínio corporativo
              informado.
            </p>
          </div>
          <label className="switch-row">
            <input
              type="checkbox"
              checked={settings.enabled}
              onChange={(e) =>
                setSettings({ ...settings, enabled: e.target.checked })
              }
            />
            <span>Autorizar login pelo Google</span>
          </label>
          <label>
            Domínio permitido
            <input
              placeholder="empresa.com.br"
              value={settings.allowed_domain}
              onChange={(e) =>
                setSettings({ ...settings, allowed_domain: e.target.value })
              }
            />
          </label>
          {saved && <div className="alert success">Configuração salva.</div>}
          <button className="primary" onClick={save}>
            Salvar configuração
          </button>
        </section>
        <AccountManager />
      </div>
    </>
  );
}
function saoPauloDate(offsetDays = 0) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date(Date.now() + offsetDays * 86400000));
}
function PreviewDashboard() {
  const [data, setData] = useState(null),
    [error, setError] = useState(""),
    [periodOpen, setPeriodOpen] = useState(false),
    [period, setPeriod] = useState({ key: "history", label: "Histórico desde 2024", from: "2024-01-01", to: saoPauloDate() });
  const load = (selectedPeriod = period) =>
    api(`/operations/summary?from=${encodeURIComponent(selectedPeriod.from)}&to=${encodeURIComponent(selectedPeriod.to.length === 10 ? `${selectedPeriod.to}T23:59:59.999Z` : selectedPeriod.to)}`)
      .then((r) => setData(r.data))
      .catch((e) => setError(e.message));
  useEffect(() => {
    document.title = "NEXO | Visão geral";
    load();
  }, []);
  const applyPeriod = (next) => { setPeriod(next); setPeriodOpen(false); load(next); };
  const t = data?.totals || {},
    regions = data?.byRegional || [],
    cities = data?.byCity || [],
    reasons = data?.byCloseReason || [],
    alertReasons = reasons.filter((item) => !String(item.close_reason || "").toLowerCase().includes("conclu")),
    closed = Number(t.completed_count || 0),
    total = Number(t.total_count || 0),
    other = Math.max(0, closed - Number(t.successful_count || 0)),
    max = Math.max(1, ...regions.map((x) => Number(x.total || 0)));
  const pct = closed
    ? ((Number(t.successful_count || 0) / closed) * 100).toFixed(1)
    : "0.0";
  return (
    <>
      <div className="pagehead">
        <div>
          <h1>Visão geral</h1>
          <p>Gestão de implantação de redes</p>
        </div>
        <div className="actions">
          <button className="btn" onClick={() => setPeriodOpen(true)}>
            <CalendarDays size={15} />
            {period.label}
          </button>
          <button className="btn primary" onClick={() => load()}>
            <RefreshCw size={15} />
            Atualizar
          </button>
        </div>
      </div>
      <section className="banner">
        <div>
          <div className="eyebrow">NEXO</div>
          <h2>Da demanda à conexão.</h2>
          <p>
            Uma visão integrada das ordens de instalação e mudanças de endereço.
          </p>
        </div>
        <div className="banner-meta">
          <div>
            <small>Ordens finalizadas</small>
            <b>{data ? formatNumber(closed) : "—"}</b>
          </div>
        </div>
      </section>
      <div className="grid kpis">
        <PreviewMetric
          title="Ordens carregadas"
          value={data ? formatNumber(total) : "—"}
          desc="Histórico importado do HubSoft"
          icon={<ClipboardList />}
          tone="blue"
        />
        <PreviewMetric
          title="Finalizadas"
          value={data ? formatNumber(closed) : "—"}
          desc={
            total
              ? `${((closed / total) * 100).toFixed(1)}% das ordens carregadas`
              : "Sem dados"
          }
          icon={<CheckCircle2 />}
          tone="green"
          progress={total ? (closed / total) * 100 : 0}
        />
        <PreviewMetric
          title="Em aberto"
          value={data ? formatNumber(t.open_count || 0) : "—"}
          desc={total ? `${((Number(t.open_count || 0) / total) * 100).toFixed(1)}% das ordens carregadas` : "Em acompanhamento"}
          icon={<ClockIcon />}
          tone="amber"
          progress={total ? (Number(t.open_count || 0) / total) * 100 : 0}
        />
        <PreviewMetric
          title="Alertas de fechamento"
          value={data ? formatNumber(t.alerts_count || 0) : "—"}
          desc={closed ? `${((Number(t.alerts_count || 0) / closed) * 100).toFixed(1)}% das finalizadas` : "Motivos para validação"}
          icon={<ShieldCheck />}
          tone="rose"
          progress={closed ? (Number(t.alerts_count || 0) / closed) * 100 : 0}
        />
      </div>
      {error && (
        <div className="notice warn">
          Não foi possível ler os indicadores. Verifique a conexão com o
          HubSoft.
        </div>
      )}
      <div className="grid dashboard-row">
        <section className="card">
          <div className="card-head">
            <div>
              <h2>Ordens por regional</h2>
              <p>Maiores volumes no histórico</p>
            </div>
            <button className="btn" type="button" onClick={() => window.dispatchEvent(new CustomEvent("nexo:navigate", { detail: "regionals" }))}>Ver regionais <ChevronRight size={14}/></button>
          </div>
          <div className="chart-body preview-bars">
            {regions.length ? (
              regions.slice(0, 6).map((r) => (
                <div className="bar-row" key={r.regional}>
                  <span>{r.regional || "Sem regional"}</span>
                  <div className="progress">
                    <i
                      style={{
                        width: `${Math.max(3, Math.round((Number(r.total || 0) / max) * 100))}%`,
                      }}
                    />
                  </div>
                  <b>{formatNumber(r.total)}</b>
                </div>
              ))
            ) : (
              <Empty
                title="Sem dados de regional"
                description="Aguarde a sincronização do HubSoft."
              />
            )}
          </div>
        </section>
        <section className="card">
          <div className="card-head">
            <div>
              <h2>Resultado das ordens</h2>
              <p>{closed || 0} ordens finalizadas</p>
            </div>
          </div>
          <div className="chart-body donut-wrap">
            <div className="donut" style={{ "--donut-pct": `${pct}%` }}>
              <div className="center">
                <b>{pct}%</b>
                <small>Concluídas</small>
              </div>
            </div>
            <div className="chart-legend">
              <div className="legend-row">
                <span>
                  <i style={{ background: "#10998b" }} />
                  Concluídas
                </span>
                <b>{Number(t.successful_count || 0)}</b>
              </div>
              <div className="legend-row">
                <span>
                  <i style={{ background: "#c98331" }} />
                  Outros fechamentos
                </span>
                <b>{other}</b>
              </div>
              <div className="legend-row">
                <span>Total</span>
                <b>{closed || 0}</b>
              </div>
            </div>
            <p className="card-note">Os demais fechamentos incluem motivos técnicos e não técnicos. A classificação deve ser validada.</p>
          </div>
        </section>
      </div>
      <div className="grid subgrid">
        <section className="card">
          <div className="card-head">
            <div>
              <h2>Principais motivos de alerta</h2>
              <p>Ocorrências por motivo de fechamento</p>
            </div>
            <button className="btn" type="button" onClick={() => window.dispatchEvent(new CustomEvent("nexo:navigate", { detail: "service-orders-installation" }))}>Ver ordens <ChevronRight size={14}/></button>
          </div>
          <div className="chart-body preview-bars">
            {reasons.length ? (
                alertReasons.slice(0, 5).map((r) => (
                <div className="bar-row clickable" key={r.close_reason} onClick={() => { localStorage.setItem("nexo-order-filters", JSON.stringify({ status: "done", reason: r.close_reason, from: period.from, to: period.to })); window.dispatchEvent(new CustomEvent("nexo:navigate", { detail: "service-orders-installation" })); }}>
                  <span>{r.close_reason || "Não informado"}</span>
                  <div className="progress">
                    <i
                      style={{
                        width: `${Math.max(3, Math.round((Number(r.total || 0) / Math.max(1, ...alertReasons.map((x) => Number(x.total || 0)))) * 100))}%`,
                        background: "#c98331",
                      }}
                    />
                  </div>
                  <b>{formatNumber(r.total)}</b>
                </div>
              ))
            ) : (
              <Empty
                title="Nenhum fechamento registrado"
                description="Os motivos aparecerão após a leitura das ordens finalizadas."
              />
            )}
          </div>
        </section>
        <section className="card">
          <div className="card-head">
            <div>
              <h2>Principais cidades</h2>
              <p>Volume informado na origem</p>
            </div>
            <button className="btn" type="button" onClick={() => window.dispatchEvent(new CustomEvent("nexo:navigate", { detail: "cities" }))}>Ver cidades <ChevronRight size={14}/></button>
          </div>
          <div className="chart-body preview-bars">
            {cities.slice(0, 5).map((c) => (
              <div className="bar-row clickable" key={`${c.city}-${c.regional}`} onClick={() => { localStorage.setItem("nexo-order-filters", JSON.stringify({ city: c.city, from: period.from, to: period.to })); window.dispatchEvent(new CustomEvent("nexo:navigate", { detail: "service-orders-installation" })); }}>
                <span>{c.city || "Não identificada"}</span>
                <div className="progress">
                  <i
                    style={{
                      width: `${Math.max(3, Math.round((Number(c.total || 0) / Math.max(1, ...cities.map((x) => Number(x.total || 0)))) * 100))}%`,
                      background: "#3976b9",
                    }}
                  />
                </div>
                <b>{formatNumber(c.total)}</b>
              </div>
            ))}
            {!cities.length && (
              <Empty
                title="Nenhuma cidade carregada"
                description="As cidades serão vinculadas durante a sincronização."
              />
            )}
          </div>
        </section>
      </div>
      {periodOpen && <Dialog title="Período do histórico" subtitle="Escolha o intervalo usado em todos os indicadores desta página." onClose={() => setPeriodOpen(false)} small><div className="period-options">{[["today","Hoje",new Date().toISOString().slice(0,10),new Date().toISOString().slice(0,10)],["yesterday","Ontem",new Date(Date.now()-86400000).toISOString().slice(0,10),new Date(Date.now()-86400000).toISOString().slice(0,10)],["7d","Últimos 7 dias",new Date(Date.now()-6*86400000).toISOString().slice(0,10),new Date().toISOString().slice(0,10)],["30d","Últimos 30 dias",new Date(Date.now()-29*86400000).toISOString().slice(0,10),new Date().toISOString().slice(0,10)],["month","Este mês",new Date(new Date().getFullYear(),new Date().getMonth(),1).toISOString().slice(0,10),new Date().toISOString().slice(0,10)],["history","Histórico desde 2024","2024-01-01",new Date().toISOString().slice(0,10)]].map(([key,label,from,to]) => <button key={key} type="button" className={period.key === key ? "selected" : ""} onClick={() => applyPeriod({ key, label, from, to })}>{label}</button>)}</div><div className="form-grid"><label className="field"><span>Data inicial</span><input type="date" value={period.from} onChange={(e) => setPeriod({ ...period, key: "custom", label: "Período personalizado", from: e.target.value })}/></label><label className="field"><span>Data final</span><input type="date" value={period.to} onChange={(e) => setPeriod({ ...period, key: "custom", label: "Período personalizado", to: e.target.value })}/></label></div><div className="dialog-footer"><button className="btn primary" type="button" onClick={() => applyPeriod(period)}>Aplicar período</button></div></Dialog>}
    </>
  );
}
function orderStatusTone(status) {
  if (["done", "completed"].includes(status)) return "green";
  if (["cancelled", "not_done"].includes(status)) return "rose";
  if (status === "open") return "amber";
  return "blue";
}
function DetailField({ label, children }) {
  return <div><small>{label}</small><b>{children}</b></div>;
}
function ClockIcon() {
  return <Clock size={18} aria-hidden="true" />;
}
function formatNumber(value) {
  if (value === null || value === undefined || value === "") return "—";
  return new Intl.NumberFormat("pt-BR").format(Number(value));
}
function PreviewMetric({ title, value, desc, icon, tone, progress }) {
  return (
    <div className="card metric">
      <div className="metric-top">
        <span>{title}</span>
        <span className={`metric-icon ${tone || ""}`}>{icon}</span>
      </div>
      <strong>{typeof value === "number" ? formatNumber(value) : value}</strong>
      <small>{desc}</small>
      {progress !== undefined && <div className={`progress ${tone || ""}`}><i style={{ width: `${Math.max(0, Math.min(100, progress))}%` }} /></div>}
    </div>
  );
}
function PreviewServiceOrdersPageLegacy({ operation }) {
  const [data, setData] = useState([]),
    [page, setPage] = useState(1),
    [pages, setPages] = useState(1),
    [total, setTotal] = useState(0),
    [loading, setLoading] = useState(true),
    [selected, setSelected] = useState(null),
    [q, setQ] = useState(""),
    [status, setStatus] = useState("");
  const load = () => {
    setLoading(true);
    const p = new URLSearchParams({
      operation,
      page: String(page),
      limit: "25",
    });
    if (q.trim()) p.set("q", q.trim());
    if (status) p.set("status", status);
    api(`/service-orders?${p}`)
      .then((r) => {
        setData(r.data || []);
        setPages(r.pages || 1);
        setTotal(r.total || 0);
      })
      .catch(() => setData([]))
      .finally(() => setLoading(false));
  };
  useEffect(() => {
    document.title = `NEXO | ${operation === "installation" ? "Ordens de instalação" : "Mudanças de endereço"}`;
    load();
  }, [operation, page, status]);
  const openCount = data.filter(
      (x) => !["done", "completed"].includes(x.status),
    ).length,
    doneCount = data.filter((x) =>
      ["done", "completed"].includes(x.status),
    ).length;
  return (
    <>
      <div className="pagehead">
        <div>
          <h1>
            {operation === "installation"
              ? "Ordens de instalação"
              : "Mudanças de endereço"}
          </h1>
          <p>Consulta e acompanhamento das ordens de implantação.</p>
        </div>
        <div className="actions">
          <button className="btn ghost" onClick={load}>
            <RefreshCw size={15} />
            Atualizar
          </button>
        </div>
      </div>
      <section className="card preview-orders">
        <div className="filters preview-filter-row">
          <label>
            Regional
            <select>
              <option>Todas</option>
            </select>
          </label>
          <label>
            Cidade
            <select>
              <option>Todas</option>
            </select>
          </label>
          <label>
            Situação
            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
            >
              <option value="">Todas</option>
              <option value="open">Em aberto</option>
              <option value="done">Finalizadas</option>
            </select>
          </label>
          <label>
            Buscar
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="OS, cliente ou cidade"
            />
          </label>
          <button
            className="btn primary"
            onClick={() => {
              setPage(1);
              load();
            }}
          >
            Aplicar
          </button>
        </div>
        <div className="tabs preview-tabs">
          {[
            ["", "Todas"],
            ["open", "Em aberto"],
            ["done", "Finalizadas"],
            ["not_done", "Não concluídas"],
          ].map(([v, l]) => (
            <button
              className={`tab ${status === v ? "active" : ""}`}
              key={v}
              onClick={() => {
                setStatus(v);
                setPage(1);
              }}
            >
              {l}
              {v === "" ? ` (${total})` : ""}
            </button>
          ))}
        </div>
        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Ordem / Cliente</th>
                <th>Cidade e regional</th>
                <th>Situação</th>
                <th>Cadastro</th>
                <th>Origem</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {data.map((o) => (
                <tr
                  className="clickable"
                  key={o.id}
                  onClick={() =>
                    api(`/service-orders/${o.id}`).then((r) =>
                      setSelected(r.data),
                    )
                  }
                >
                  <td>
                    <b className="os-id">{o.external_id}</b>
                    <small>{o.customer_name || "Cliente não informado"}</small>
                  </td>
                  <td>
                    <b>{o.city || "Cidade não identificada"}</b>
                    <small>{o.regional || "Sem regional"}</small>
                  </td>
                  <td>
                    <span
                      className={`tag ${["done", "completed"].includes(o.status) ? "green" : o.status === "open" ? "amber" : "blue"}`}
                    >
                      {o.status_label || "Pendente"}
                    </span>
                  </td>
                  <td>
                    {o.source_created_at
                      ? new Date(o.source_created_at).toLocaleDateString(
                          "pt-BR",
                        )
                      : "—"}
                    <small>
                      {o.source_created_at
                        ? new Date(o.source_created_at).toLocaleTimeString(
                            "pt-BR",
                            { hour: "2-digit", minute: "2-digit" },
                          )
                        : ""}
                    </small>
                  </td>
                  <td>HubSoft</td>
                  <td>
                    <ChevronRight size={16} />
                  </td>
                </tr>
              ))}
              {!loading && !data.length && (
                <tr>
                  <td colSpan="6">
                    <Empty
                      title="Nenhuma ordem encontrada"
                      description="Ajuste os filtros ou aguarde a sincronização."
                    />
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
        <div className="table-footer">
          <span>
            {loading
              ? "Consultando..."
              : `${total} registros · Página ${page} de ${pages}`}
          </span>
          <div className="pages">
            <button
              className="page-num"
              disabled={page <= 1}
              onClick={() => setPage(page - 1)}
            >
              Anterior
            </button>
            <button
              className="page-num"
              disabled={page >= pages}
              onClick={() => setPage(page + 1)}
            >
              Próxima
            </button>
          </div>
        </div>
      </section>
      {selected && (
        <Modal
          title={`Ordem ${selected.external_id}`}
          onClose={() => setSelected(null)}
        >
          <div className="preview-modal-tabs">
            <button className="active">Resumo</button>
            <button>Histórico</button>
            <button>Evidências</button>
          </div>
          <div className="detail-grid">
            <strong>Cliente</strong>
            <span>
              {selected.client_code || "—"} · {selected.customer_name || "—"}
            </span>
            <strong>Regional</strong>
            <span>{selected.regional || "Não vinculada"}</span>
            <strong>Cidade</strong>
            <span>{selected.city || "Não identificada"}</span>
            <strong>Situação</strong>
            <span>{selected.status_label || "Pendente"}</span>
            <strong>Tipo de serviço</strong>
            <span>
              {operation === "installation"
                ? "Instalação"
                : "Mudança de endereço"}
            </span>
            <strong>Motivo de fechamento</strong>
            <span>{selected.close_reason || "Não finalizada"}</span>
            <strong>Cadastro</strong>
            <span>
              {selected.source_created_at
                ? new Date(selected.source_created_at).toLocaleString("pt-BR")
                : "—"}
            </span>
          </div>
          <div className="evidence-section">
            <h4>Evidências e auditoria</h4>
            {selected.evidence?.length ? (
              selected.evidence.map((item, i) => (
                <div className="evidence-item" key={i}>
                  <strong>
                    {item.failed
                      ? "Auditoria com falha"
                      : "Evidência registrada"}
                  </strong>
                  <small>
                    {item.closed
                      ? new Date(item.closed).toLocaleString("pt-BR")
                      : "Data não informada"}
                  </small>
                  <p>{item.evidence?.text || "Sem relato textual."}</p>
                </div>
              ))
            ) : (
              <p className="muted">
                Nenhuma evidência encontrada para esta ordem.
              </p>
            )}
          </div>
        </Modal>
      )}
    </>
  );
}
function IntegrationsPage() {
  const [data, setData] = useState([]),
    [open, setOpen] = useState(false),
    [form, setForm] = useState({
      name: "HubSoft Sempre",
      base_url: "https://api.hubsoft.com.br",
      username: "",
      password: "",
      client_id: "",
      client_secret: "",
      initial_sync_from: "2020-01-01T00:00",
      enabled: false,
    }),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState("");
  const load = () =>
    api("/integrations/hubsoft/settings").then((r) => setData(r.data));
  useEffect(() => {
    document.title = "NEXO | Integrações";
    load();
  }, []);
  async function create(e) {
    e.preventDefault();
    setBusy(true);
    setMessage("");
    try {
      const r = await api("/integrations/hubsoft", {
        method: "POST",
        body: JSON.stringify({
          name: form.name,
          base_url: form.base_url,
          enabled: form.enabled,
          initial_sync_from: form.initial_sync_from,
          credentials: {
            username: form.username,
            password: form.password,
            client_id: form.client_id,
            client_secret: form.client_secret,
          },
        }),
      });
      await api(`/integrations/hubsoft/${r.data.id}/discover`, {
        method: "POST",
      });
      setOpen(false);
      setMessage("Conexão criada. Os tipos de O.S. foram descobertos.");
      load();
    } catch (e) {
      setMessage(e.message);
    } finally {
      setBusy(false);
    }
  }
  async function sync(c, mode) {
    setBusy(true);
    try {
      const r = await api(`/integrations/hubsoft/${c.id}/sync`, {
        method: "POST",
        body: JSON.stringify({
          mode,
          from:
            mode === "initial"
              ? c.initial_sync_from || "2020-01-01T00:00"
              : undefined,
        }),
      });
      setMessage(`${r.data.imported} O.S. importadas.`);
      load();
    } catch (e) {
      setMessage(`Falha na sincronização: ${e.message}`);
    } finally {
      setBusy(false);
    }
  }
  return (
    <>
      <Header
        title="Integrações"
        subtitle="Conecte o HubSoft em modo somente leitura para carregar O.S., cidades, regionais e responsáveis."
        action={
          <button className="primary" onClick={() => setOpen(true)}>
            <Plus size={17} />
            Nova conexão
          </button>
        }
      />
      {message && <div className="alert success">{message}</div>}
      <div className="panel table-panel">
        {data.map((c) => (
          <div className="table-row" key={c.id}>
            <div>
              <strong>{c.name}</strong>
              <small>
                {c.base_url} ·{" "}
                {c.read_only ? "Somente leitura" : "Verifique as permissões"} ·{" "}
                {c.last_sync_status || "Ainda não sincronizada"}
              </small>
            </div>
            <span className={c.enabled ? "status-pill success" : "status-pill"}>
              {c.enabled ? "Ativa" : "Pausada"}
            </span>
            <button
              className="secondary"
              disabled={busy}
              onClick={() => sync(c, "initial")}
            >
              <RefreshCw size={15} />
              Carga inicial
            </button>
            <button
              className="icon-button"
              disabled={busy}
              onClick={() => sync(c, "incremental")}
            >
              <RefreshCw size={15} />
            </button>
          </div>
        ))}
        {!data.length && (
          <Empty
            title="Nenhuma integração"
            description="Cadastre a conexão HubSoft para iniciar a leitura histórica e incremental."
          />
        )}
      </div>
      {open && (
        <Modal title="Conectar HubSoft" onClose={() => setOpen(false)}>
          <form className="modal-form" onSubmit={create}>
            <label>
              Nome da conexão
              <input
                autoFocus
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </label>
            <label>
              Domínio da API
              <input
                value={form.base_url}
                onChange={(e) => setForm({ ...form, base_url: e.target.value })}
                required
              />
            </label>
            <label>
              Usuário
              <input
                value={form.username}
                onChange={(e) => setForm({ ...form, username: e.target.value })}
              />
            </label>
            <PasswordInput
              label="Senha"
              value={form.password}
              onChange={(v) => setForm({ ...form, password: v })}
            />
            <label>
              Client ID
              <input
                value={form.client_id}
                onChange={(e) =>
                  setForm({ ...form, client_id: e.target.value })
                }
              />
            </label>
            <PasswordInput
              label="Client Secret"
              value={form.client_secret}
              onChange={(v) => setForm({ ...form, client_secret: v })}
            />
            <label>
              Início da carga histórica
              <input
                type="datetime-local"
                value={form.initial_sync_from}
                onChange={(e) =>
                  setForm({ ...form, initial_sync_from: e.target.value })
                }
              />
            </label>
            <button className="primary" disabled={busy}>
              <Save size={16} />
              {busy
                ? "Validando conexão..."
                : "Salvar e descobrir tipos de O.S."}
            </button>
          </form>
        </Modal>
      )}
    </>
  );
}
function SettingsHub() {
  const [section, setSection] = useState("overview"),
    [settings, setSettings] = useState({ enabled: false, allowed_domain: "" }),
    [saved, setSaved] = useState(false);
  useEffect(() => {
    document.title = "NEXO | Configurações";
    api("/admin/security-settings")
      .then((r) => setSettings(r.googleLogin))
      .catch(() => {});
  }, []);
  async function save() {
    await api("/admin/security-settings", {
      method: "PUT",
      body: JSON.stringify(settings),
    });
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  }
  const tabs = [
    ["overview", "Visão geral"],
    ["regionals", "Regionais"],
    ["cities", "Cidades"],
    ["integrations", "Integrações"],
    ["accounts", "Contas e permissões"],
  ];
  return (
    <>
      <Header
        title="Configurações"
        subtitle="Contas, estrutura operacional e integrações do ambiente NEXO."
      />
      <div className="settings-nav">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            className={section === id ? "active" : ""}
            onClick={() => setSection(id)}
          >
            {label}
          </button>
        ))}
      </div>
      {section === "regionals" && <RegionalsPage />}
      {section === "cities" && <CitiesPage />}
      {section === "integrations" && <IntegrationsPage />}
      {section === "accounts" && <AccountManager />}
      {section === "overview" && (
        <div className="settings-grid">
          <section className="panel settings-card">
            <div>
              <span className="eyebrow">AUTENTICAÇÃO</span>
              <h3>Login com Google</h3>
              <p>
                Permite o login federado somente para o domínio corporativo
                informado.
              </p>
            </div>
            <label className="switch-row">
              <input
                type="checkbox"
                checked={settings.enabled}
                onChange={(e) =>
                  setSettings({ ...settings, enabled: e.target.checked })
                }
              />
              <span>Autorizar login pelo Google</span>
            </label>
            <label>
              Domínio permitido
              <input
                placeholder="empresa.com.br"
                value={settings.allowed_domain}
                onChange={(e) =>
                  setSettings({ ...settings, allowed_domain: e.target.value })
                }
              />
            </label>
            {saved && <div className="alert success">Configuração salva.</div>}
            <button className="primary" onClick={save}>
              Salvar configuração
            </button>
          </section>
          <section className="panel settings-card">
            <span className="eyebrow">ESTRUTURA OPERACIONAL</span>
            <h3>Regionais, cidades e integrações</h3>
            <p>
              Centralize a configuração da operação. As cidades são vinculadas a
              uma regional e o HubSoft define os tipos de O.S. lidos.
            </p>
            <button
              className="secondary"
              onClick={() => setSection("regionals")}
            >
              <Map size={16} />
              Gerenciar estrutura
            </button>
          </section>
        </div>
      )}
    </>
  );
}
function Dashboard() {
  const [data, setData] = useState(null),
    [error, setError] = useState("");
  const load = () =>
    api("/operations/summary?from=2024-01-01")
      .then((r) => setData(r.data))
      .catch((e) => setError(e.message));
  useEffect(() => {
    document.title = "NEXO | Visão geral";
    load();
  }, []);
  const totals = data?.totals || {},
    regions = data?.byRegional || [],
    cities = data?.byCity || [],
    reasons = data?.byCloseReason || [];
  const maxRegion = Math.max(1, ...regions.map((x) => Number(x.total || 0))),
    maxReason = Math.max(1, ...reasons.map((x) => Number(x.total || 0))),
    closed = Number(totals.completed_count || 0);
  return (
    <>
      <Header
        title="Visão geral"
        subtitle="Ordens do HubSoft desde 2024, separadas por situação e motivo de fechamento."
        action={
          <button className="secondary" onClick={load}>
            <RefreshCw size={16} />
            Atualizar
          </button>
        }
      />
      <div className="hero-strip">
        <div>
          <span className="eyebrow">HUBSOFT · HISTÓRICO DESDE 2024</span>
          <h2>Instalações e mudanças de endereço.</h2>
          <p>
            Ordens abertas permanecem em tratativa; ordens encerradas são
            separadas pelo motivo informado no HubSoft.
          </p>
        </div>
        <div className="hero-stat">
          <Activity size={20} />
          <strong>{closed || "—"}</strong>
          <span>O.S. finalizadas no período</span>
        </div>
      </div>
      <div className="metric-grid">
        <Metric
          label="O.S. carregadas"
          value={totals.total_count ?? "—"}
          tone="navy"
        />
        <Metric
          label="O.S. finalizadas"
          value={totals.completed_count ?? "—"}
          tone="teal"
        />
        <Metric
          label="Alertas de fechamento"
          value={totals.alerts_count ?? "—"}
          tone="blue"
        />
        <Metric
          label="O.S. abertas"
          value={totals.open_count ?? "—"}
          tone="orange"
        />
      </div>
      {error && (
        <div className="alert warning">
          Não foi possível ler os indicadores. Verifique a sincronização
          HubSoft.
        </div>
      )}
      <section className="section-grid">
        <div className="panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">DISTRIBUIÇÃO</span>
              <h3>O.S. por regional</h3>
            </div>
            <span className="muted">Atualização automática a cada 30 min</span>
          </div>
          {regions.length ? (
            regions.map((r) => (
              <div className="chart-row" key={r.regional}>
                <div>
                  <strong>{r.regional}</strong>
                  <small>
                    {r.completed} finalizadas · {r.alerts} alertas
                  </small>
                </div>
                <div className="chart-track">
                  <span
                    style={{
                      width: `${Math.max(4, Math.round((Number(r.total || 0) / maxRegion) * 100))}%`,
                    }}
                  />
                </div>
                <b>{formatNumber(r.total)}</b>
              </div>
            ))
          ) : (
            <Empty
              title="Sem dados de regional"
              description="A associação cidade-regional será aplicada na sincronização."
            />
          )}
        </div>
        <div className="panel">
          <div className="panel-head">
            <div>
              <span className="eyebrow">FECHAMENTOS</span>
              <h3>Motivos de fechamento</h3>
            </div>
            <span className="muted">{closed} O.S. finalizadas</span>
          </div>
          {reasons.length ? (
            reasons.map((r) => {
              const pct = closed
                ? Math.round((Number(r.total || 0) / closed) * 100)
                : 0;
              return (
                <div className="chart-row reason-row" key={r.close_reason}>
                  <div>
                    <strong>{r.close_reason}</strong>
                    <small>
                      {r.installation} instalações · {r.address_change} mudanças
                      · {pct}% do total
                    </small>
                  </div>
                  <div className="chart-track reason-track">
                    <span
                      style={{
                        width: `${Math.max(4, Math.round((Number(r.total || 0) / maxReason) * 100))}%`,
                      }}
                    />
                  </div>
                  <b>{r.total}</b>
                </div>
              );
            })
          ) : (
            <Empty
              title="Nenhum fechamento registrado"
              description="Os motivos aparecem após a leitura das O.S. encerradas."
            />
          )}
        </div>
      </section>
      <section className="panel">
        <div className="panel-head">
          <div>
            <span className="eyebrow">RANKING</span>
            <h3>Principais cidades</h3>
          </div>
          <span className="muted">Volume total de O.S.</span>
        </div>
        <div className="city-grid">
          {cities.slice(0, 10).map((c, i) => (
            <div className="city-card" key={`${c.city}-${c.regional}`}>
              <span>{String(i + 1).padStart(2, "0")}</span>
              <div>
                <strong>{c.city}</strong>
                <small>{c.regional}</small>
              </div>
              <b>{c.total}</b>
            </div>
          ))}
          {!cities.length && (
            <Empty
              title="Nenhuma cidade carregada"
              description="As cidades aparecem automaticamente a partir do HubSoft."
            />
          )}
        </div>
      </section>
    </>
  );
}
