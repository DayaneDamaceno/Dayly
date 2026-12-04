import { useState } from 'react';
import { useSync, syncNow, signOut } from '../sync';
import { sendCode, verifyCode } from '../sync/supabase';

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
  const [code, setCode] = useState('');
  const [step, setStep] = useState<'email' | 'code'>('email');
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

  const send = async () => {
    const e = email.trim().toLowerCase();
    if (!/^\S+@\S+\.\S+$/.test(e)) { setMsg('Confira o e-mail.'); return; }
    setBusy(true); setMsg(null);
    try { await sendCode(e); setStep('code'); setMsg('Enviamos um código para ' + e + '. Pode demorar 1 minuto; olhe o spam também.'); }
    catch (err) { setMsg((err as Error).message); }
    finally { setBusy(false); }
  };
  const verify = async () => {
    setBusy(true); setMsg(null);
    try { await verifyCode(email.trim().toLowerCase(), code.replace(/\D/g, '')); setCode(''); setStep('email'); }
    catch (err) { setMsg((err as Error).message); }
    finally { setBusy(false); }
  };

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
      <div className="tiny muted">Entre com seu e-mail para guardar tudo na nuvem. Se trocar de celular, é só entrar de novo.</div>
      {step === 'email' ? (
        <div style={{ display: 'flex', gap: 8 }}>
          <label htmlFor="bk-email" className="sr">E-mail</label>
          <input id="bk-email" className="field" type="email" inputMode="email" autoComplete="email" placeholder="seu@email.com" value={email} onChange={e => setEmail(e.target.value)} onKeyDown={e => e.key === 'Enter' && send()} />
          <button className="chip on" style={{ height: 48 }} disabled={busy} onClick={send}>{busy ? '…' : 'Enviar código'}</button>
        </div>
      ) : (
        <>
          <div style={{ display: 'flex', gap: 8 }}>
            <label htmlFor="bk-code" className="sr">Código do e-mail</label>
            <input id="bk-code" className="field" type="text" inputMode="numeric" autoComplete="one-time-code" placeholder="Código de 6 dígitos" maxLength={10} value={code} onChange={e => setCode(e.target.value)} onKeyDown={e => e.key === 'Enter' && verify()}
              style={{ fontSize: 22, fontWeight: 700, letterSpacing: '0.2em' }} />
            <button className="chip on" style={{ height: 48 }} disabled={busy || code.replace(/\D/g, '').length < 6} onClick={verify}>{busy ? '…' : 'Entrar'}</button>
          </div>
          <button className="ghost" onClick={() => { setStep('email'); setMsg(null); setCode(''); }}>Trocar e-mail ou pedir outro código</button>
        </>
      )}
      {msg && <div className="small" style={{ background: 'var(--bg)', borderRadius: 12, padding: '10px 12px' }}>{msg}</div>}
    </div>
  );
}
