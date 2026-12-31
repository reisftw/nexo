import React, { useEffect, useState } from 'react';
import { RefreshCw, Database, AlertTriangle, CheckCircle2 } from 'lucide-react';

async function request(path, options = {}) {
  const response = await fetch(`/api${path}`, { credentials: 'include', headers: { 'Content-Type': 'application/json' }, ...options });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body.error || `HTTP_${response.status}`);
  return body;
}

export function RevoStructurePanel() {
  const [state, setState] = useState(null), [running, setRunning] = useState(false), [error, setError] = useState('');
  const load = () => request('/admin/revo-structure/status').then((body) => setState(body.data)).catch((e) => setError(e.message));
  useEffect(() => { load(); }, []);
  async function synchronize() {
    setRunning(true); setError('');
    try { await request('/admin/revo-structure/sync', { method: 'POST', body: '{}' }); await load(); }
    catch (e) { setError(e.message); }
    finally { setRunning(false); }
  }
  const counts = state?.counts || {};
  return <section className="panel settings-card revo-structure-panel">
    <div className="panel-head"><div><span className="eyebrow">FONTE OPERACIONAL</span><h3>Estrutura do REVO</h3><p>Regionais, cidades e equipes importadas em modo somente leitura.</p></div><button className="secondary" onClick={synchronize} disabled={running}><RefreshCw size={15} className={running ? 'spin' : ''}/>{running ? 'Sincronizando...' : 'Atualizar estrutura'}</button></div>
    {error && <div className="alert danger"><AlertTriangle size={15}/>Não foi possível sincronizar: {error}</div>}
    <div className="structure-stats"><div><Database size={16}/><b>{counts.regionals ?? '—'}</b><small>Regionais importadas</small></div><div><Database size={16}/><b>{counts.cities ?? '—'}</b><small>Cidades canônicas</small></div><div><Database size={16}/><b>{counts.responsibles ?? '—'}</b><small>Responsáveis operacionais</small></div><div><AlertTriangle size={16}/><b>{counts.pending_issues ?? '—'}</b><small>Pendências de vínculo</small></div></div>
    <div className="structure-sync-note"><CheckCircle2 size={16}/><span>{state?.last ? `Última sincronização: ${new Date(state.last.started_at).toLocaleString('pt-BR')} · ${state.last.status === 'completed' ? 'Concluída' : state.last.status}` : 'Nenhuma sincronização executada ainda.'}</span></div>
  </section>;
}
