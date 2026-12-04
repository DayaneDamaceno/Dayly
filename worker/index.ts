// Worker do Dayly: serve o app (dist/) e cuida dos lembretes.
// O app manda a lista dos próximos lembretes; um Durable Object por conta dispara cada um na hora.
// Nenhum dado de treino/comida chega aqui: só o texto do lembrete e o horário.
import { DurableObject } from 'cloudflare:workers';
import { publicKeyOf, sendPush, type Jwk, type PushSub } from './push';

export interface Env {
  ASSETS: Fetcher;
  PUSH: DurableObjectNamespace<PushBox>;
  VAPID_JWK?: string;      // segredo (Cloudflare → Settings → Variables and Secrets)
  SUPABASE_URL: string;
  SUPABASE_KEY: string;    // chave publishable (pública)
  PUSH_SUBJECT: string;
}
export interface Item { at: number; title: string; body: string; tag: string }

const json = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

/** Quem está chamando? Confere o login do backup direto no Supabase. */
async function userOf(req: Request, env: Env): Promise<string | null> {
  const auth = req.headers.get('authorization');
  if (!auth?.startsWith('Bearer ')) return null;
  const r = await fetch(env.SUPABASE_URL + '/auth/v1/user', { headers: { apikey: env.SUPABASE_KEY, authorization: auth } });
  if (!r.ok) return null;
  const u = (await r.json()) as { id?: string };
  return u.id || null;
}

const clean = (items: unknown): Item[] => (Array.isArray(items) ? items : []).slice(0, 300).flatMap(x => {
  const i = x as Partial<Item>;
  if (typeof i.at !== 'number' || typeof i.title !== 'string' || typeof i.body !== 'string') return [];
  return [{ at: i.at, title: i.title.slice(0, 80), body: i.body.slice(0, 200), tag: String(i.tag || 'dayly').slice(0, 40) }];
});
const validSub = (s: unknown): s is PushSub => {
  const x = s as PushSub;
  return !!x && typeof x.endpoint === 'string' && x.endpoint.startsWith('https://') && typeof x.keys?.p256dh === 'string' && typeof x.keys?.auth === 'string';
};

export default {
  async fetch(req: Request, env: Env): Promise<Response> {
    const url = new URL(req.url);
    if (!url.pathname.startsWith('/api/')) return env.ASSETS.fetch(req);
    if (url.pathname === '/api/push/key') {
      if (!env.VAPID_JWK) return json({ error: 'Lembretes ainda não configurados no servidor.' }, 503);
      return json({ key: publicKeyOf(JSON.parse(env.VAPID_JWK) as Jwk) });
    }
    if (!url.pathname.startsWith('/api/push/')) return json({ error: 'não encontrado' }, 404);
    if (!env.VAPID_JWK) return json({ error: 'Lembretes ainda não configurados no servidor.' }, 503);
    const uid = await userOf(req, env);
    if (!uid) return json({ error: 'Entre no backup para usar os lembretes.' }, 401);
    const box = env.PUSH.get(env.PUSH.idFromName(uid));
    const action = url.pathname.slice('/api/push/'.length);
    if (req.method === 'POST' && action === 'sync') {
      const b = (await req.json().catch(() => null)) as { subscription?: unknown; items?: unknown } | null;
      if (!b || !validSub(b.subscription)) return json({ error: 'inscrição inválida' }, 400);
      return json(await box.sync(b.subscription, clean(b.items)));
    }
    if (req.method === 'POST' && action === 'cardio') {
      const b = (await req.json().catch(() => null)) as { items?: unknown } | null;
      return json(await box.cardio(clean(b?.items)));
    }
    if (req.method === 'POST' && action === 'test') return json(await box.test());
    if (req.method === 'POST' && action === 'off') { await box.off(); return json({ ok: true }); }
    return json({ error: 'não encontrado' }, 404);
  }
} satisfies ExportedHandler<Env>;

/** Um por conta: guarda a inscrição do iPhone e a fila de lembretes, e acorda no horário do próximo. */
export class PushBox extends DurableObject<Env> {
  private async jwk() { return JSON.parse(this.env.VAPID_JWK!) as Jwk; }

  async sync(sub: PushSub, items: Item[]) {
    const now = Date.now();
    const future = items.filter(i => i.at > now - 60_000).sort((a, b) => a.at - b.at);
    await this.ctx.storage.put({ sub, items: future });
    await this.schedule();
    return { ok: true, scheduled: future.length, next: future[0]?.at ?? null };
  }

  /** Avisos do cardio em andamento: lista própria, para não apagar os lembretes. */
  async cardio(items: Item[]) {
    const now = Date.now();
    const future = items.filter(i => i.at > now - 5_000).slice(0, 120);
    await this.ctx.storage.put('cardio', future);
    await this.schedule();
    return { ok: true, scheduled: future.length };
  }

  async test() {
    const sub = await this.ctx.storage.get<PushSub>('sub');
    if (!sub) return { ok: false, error: 'Sem inscrição neste aparelho.' };
    const status = await sendPush(sub, { title: 'Dayly', body: 'Lembretes funcionando! 💪', tag: 'teste' }, await this.jwk(), this.env.PUSH_SUBJECT, 600);
    if (status === 404 || status === 410) await this.off();
    return { ok: status >= 200 && status < 300, status };
  }

  async off() {
    await this.ctx.storage.deleteAll();
    await this.ctx.storage.deleteAlarm();
  }

  /** Acorda no próximo aviso (lembretes ou cardio). */
  private async schedule() {
    const items = (await this.ctx.storage.get<Item[]>('items')) || [];
    const cardio = (await this.ctx.storage.get<Item[]>('cardio')) || [];
    const next = Math.min(...items.map(i => i.at), ...cardio.map(i => i.at));
    if (Number.isFinite(next)) await this.ctx.storage.setAlarm(Math.max(Date.now() + 500, next));
    else await this.ctx.storage.deleteAlarm();
  }

  async alarm() {
    const sub = await this.ctx.storage.get<PushSub>('sub');
    const items = (await this.ctx.storage.get<Item[]>('items')) || [];
    const cardio = (await this.ctx.storage.get<Item[]>('cardio')) || [];
    if (!sub) return;
    const now = Date.now();
    // lembretes podem sair até 30 s antes; aviso do cardio tem que ser na hora
    const due = items.filter(i => i.at <= now + 30_000), rest = items.filter(i => i.at > now + 30_000);
    const cDue = cardio.filter(i => i.at <= now + 1_000), cRest = cardio.filter(i => i.at > now + 1_000);
    const jwk = await this.jwk();
    for (const i of due) {
      if (now - i.at > 2 * 3600_000) continue; // passou muito da hora: não manda lembrete velho
      const status = await sendPush(sub, { title: i.title, body: i.body, tag: i.tag }, jwk, this.env.PUSH_SUBJECT);
      if (status === 404 || status === 410) { await this.off(); return; }
    }
    for (const i of cDue) {
      if (now - i.at > 60_000) continue; // aviso de troca atrasado não serve mais
      const status = await sendPush(sub, { title: i.title, body: i.body, tag: i.tag }, jwk, this.env.PUSH_SUBJECT, 60, 'high');
      if (status === 404 || status === 410) { await this.off(); return; }
    }
    await this.ctx.storage.put({ items: rest, cardio: cRest });
    await this.schedule();
  }
}
