import { useState } from 'react';
import { useSync, syncNow, signOut } from '../sync';
import { signIn, signUp } from '../sync/supabase';

const ago = (t: number | null) => {
  if (!t) return 'nunca';
  const m = Math.round((Date.now() - t) / 60000);
  if (m < 1) return 'agora há pouco';
  if (m < 60) return 'há ' + m + ' min';
  const d = new Date(t);
  return d.toLocaleDateString('pt-BR', { day: 'numeric', month: 'short' }) + ', ' + d.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
};

export default function Backup() {
  const sync = useSync();
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');
  const [mode, setMode] = useState<'entrar' | 'criar'>(() => (localStorage.getItem('had-account') ? 'entrar' : 'criar'));
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<string | null>(null);

  if (sync.session) {
    const label = { off: '', idle: 'Em dia', syncing: 'Enviando…', error: 'Deu erro', offline: 'Sem internet: envia quando voltar' }[sync.status];
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
        <div className="row" style={{ borderTop: 0 }}><span>Conta</span><strong style={{ fontSize: 13 }}>{sync.email}</strong></div>
        <div className="row"><span>Último backup</span><strong>{ago(sync.lastOk)}</strong></div>
        <div className="row"><span>Situação</span><strong style={{ color: sync.status === 'error' ? '#B3261E' : sync.status === 'idle' ? 'var(--blue-d)' : 'var(--ink)' }}>{label}</strong></div>
        {sync.error && <div className="tiny" style={{ color: '#B3261E' }}>{sync.error}</div>}
        <div className="grid2">
          <button className="ghost" disabled={sync.status === 'syncing'} onClick={() => void syncNow()}>Fazer backup agora</button>
          <button className="ghost outline" onClick={() => { if (confirm('Sair da conta? Seus dados continuam neste iPhone, mas param de ir para a nuvem.')) void signOut(); }}>Sair</button>
        </div>
        <div className="tiny muted">Cada alteração vai para a nuvem em poucos segundos. Sem internet, guarda aqui e envia quando voltar.</div>
      </div>
    );
  }

  const go = async () => {
    const e = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(e)) { setMsg('Confira o e-mail.'); return; }
    if (pass.length < 8) { setMsg('A senha precisa ter pelo menos 8 caracteres.'); return; }
    setBusy(true); setMsg(null);
    try {
      if (mode === 'criar') {
        const r = await signUp(e, pass);
        if (r === 'confirm') { setMsg('Conta criada, mas o Supabase pediu confirmação por e-mail. Desligue "Confirm email" (veja as instruções) e depois use Entrar.'); setMode('entrar'); return; }
      } else await signIn(e, pass);
      localStorage.setItem('had-account', '1');
      setPass('');
    } catch (err) { setMsg((err as Error).message); }
    finally { setBusy(false); }
  };

  return (
    <form style={{ display: 'flex', flexDirection: 'column', gap: 8 }} onSubmit={ev => { ev.preventDefault(); void go(); }}>
      <div className="seg">
        <button type="button" className={mode === 'criar' ? 'on' : ''} onClick={() => { setMode('criar'); setMsg(null); }}>Criar conta</button>
        <button type="button" className={mode === 'entrar' ? 'on' : ''} onClick={() => { setMode('entrar'); setMsg(null); }}>Entrar</button>
      </div>
      <label htmlFor="bk-email" className="sr">E-mail</label>
      <input id="bk-email" name="email" className="field" type="email" inputMode="email" autoComplete="username" autoCapitalize="none" placeholder="seu@email.com" value={email} onChange={e => setEmail(e.target.value)} />
      <label htmlFor="bk-pass" className="sr">Senha</label>
      <input id="bk-pass" name="password" className="field" type="password" autoComplete={mode === 'criar' ? 'new-password' : 'current-password'} placeholder={mode === 'criar' ? 'Crie uma senha (o iPhone sugere)' : 'Senha'} value={pass} onChange={e => setPass(e.target.value)} />
      <button type="submit" className="btn dark" disabled={busy}>{busy ? 'Aguarde…' : mode === 'criar' ? 'Criar conta e ligar backup' : 'Entrar e ligar backup'}</button>
      <div className="tiny muted">{mode === 'criar' ? 'Só na primeira vez. Aceite a senha forte que o iPhone sugere: ela fica salva nas suas Senhas e é preenchida com Face ID.' : 'Se trocar de celular, é só entrar de novo que tudo volta.'}</div>
      {msg && <div className="small" style={{ background: 'var(--bg)', borderRadius: 12, padding: '10px 12px' }}>{msg}</div>}
    </form>
  );
}
