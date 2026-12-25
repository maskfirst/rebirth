// Rebirth: pošiljanje potisnih obvestil. Kliče jo samo sprožilec v bazi (glava x-push-secret).
import webpush from 'npm:web-push@3.6.7';

const URL_ = Deno.env.get('SUPABASE_URL')!;
const KEY = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
const rpc = async (fn: string, args: unknown = {}) => {
  const r = await fetch(`${URL_}/rest/v1/rpc/${fn}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', apikey: KEY, Authorization: `Bearer ${KEY}` },
    body: JSON.stringify(args),
  });
  if (!r.ok) throw new Error(`${fn}: ${r.status} ${await r.text()}`);
  const t = await r.text();
  return t ? JSON.parse(t) : null;
};
const same = (a: string, b: string) => {
  if (a.length !== b.length) return false;
  let d = 0;
  for (let i = 0; i < a.length; i++) d |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return d === 0;
};

Deno.serve(async (req: Request) => {
  try {
    let cfg = await rpc('_push_config');
    if (!same(req.headers.get('x-push-secret') ?? '', cfg.push_secret)) return new Response('forbidden', { status: 403 });
    if (!cfg.vapid_public) {
      const k = webpush.generateVAPIDKeys();
      await rpc('_push_init', { p_public: k.publicKey, p_private: k.privateKey });
      cfg = await rpc('_push_config');
    }
    const { group_id, actor, note } = await req.json();
    if (!group_id) return Response.json({ ready: true });

    webpush.setVapidDetails('https://maskfirst.github.io/rebirth/', cfg.vapid_public, cfg.vapid_private);
    const subs = await rpc('_push_targets', { p_group: group_id, p_actor: actor });
    const results = await Promise.all(subs.map(async (s: { endpoint: string; p256dh: string; auth: string }) => {
      try {
        const r = await webpush.sendNotification(
          { endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } },
          JSON.stringify(note), { TTL: 86400, urgency: 'high' });
        return r.statusCode;
      } catch (e) {
        const code = (e as { statusCode?: number }).statusCode ?? 0;
        if (code === 404 || code === 410) await rpc('_push_gone', { p_endpoint: s.endpoint }); // naprava ni več naročena
        else console.error('push', new URL(s.endpoint).host, code, String((e as Error).message), (e as { body?: string }).body ?? '');
        return code;
      }
    }));
    return Response.json({ results });
  } catch (e) {
    console.error(e);
    return new Response('error', { status: 500 });
  }
});
