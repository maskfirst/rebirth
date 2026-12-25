/* ===== Rebirth · povezava v živo =====
   Supabase Realtime (broadcast): "tipka" in "novo sporočilo". Vsebina sporočil tu nikoli ne potuje,
   ime kanala pa je ID skupine, ki ga poznajo samo člani. Brez povezave klepet deluje naprej z osveževanjem. */
const live = { ws: null, topic: null, ref: 0, joined: false, fails: 0, retry: null, sentAt: 0, typing: {} };
const LIVE_URL = SB_URL.replace('https', 'wss') + '/realtime/v1/websocket?vsn=1.0.0&apikey=' + SB_KEY;

function liveRaw(topic, event, payload) {
  if (live.ws && live.ws.readyState === 1) live.ws.send(JSON.stringify({ topic, event, payload, ref: String(++live.ref) }));
}
function liveSend(event) {
  if (live.joined) liveRaw(live.topic, 'broadcast', { type: 'broadcast', event, payload: { m: myId() } });
}

/* Poveži, zamenjaj skupino ali prekini, glede na trenutno stanje */
function liveSync() {
  const want = inGroup() && document.visibilityState === 'visible' ? 'realtime:g-' + cloud.data.group.id : null;
  if (want === live.topic) return;
  clearTimeout(live.retry);
  const old = live.ws;
  live.ws = null; live.joined = false; live.topic = want; live.sentAt = 0;
  clearTyping();
  if (old) old.close();
  if (!want) return;

  let ws;
  try { ws = new WebSocket(LIVE_URL); } catch (e) { return; }
  live.ws = ws;
  ws.onopen = () => liveRaw(want, 'phx_join', { config: { broadcast: { self: false, ack: false }, presence: { key: '' }, postgres_changes: [], private: false } });
  ws.onmessage = e => {
    if (ws !== live.ws) return;
    const d = JSON.parse(e.data);
    if (d.topic !== want) return;
    if (d.event === 'phx_reply' && d.payload.status === 'ok') { live.joined = true; live.fails = 0; }
    else if (d.event === 'phx_error' || d.event === 'phx_close') ws.close();
    else if (d.event === 'broadcast') onLive(d.payload.event, (d.payload.payload || {}).m);
  };
  ws.onclose = () => {
    if (ws !== live.ws) return; // namerno zamenjana povezava
    live.ws = null; live.joined = false; live.topic = null;
    clearTyping();
    live.retry = setTimeout(liveSync, Math.min(60000, 2000 * 2 ** live.fails++));
  };
}
setInterval(() => liveRaw('phoenix', 'heartbeat', {}), 25000);
document.addEventListener('visibilitychange', liveSync);

function onLive(event, id) {
  if (!id || id === myId() || !memberById(id)) return;
  if (event === 'typing') {
    clearTimeout(live.typing[id]);
    live.typing[id] = setTimeout(() => { delete live.typing[id]; drawTyping(); }, 6000);
    drawTyping();
  } else if (event === 'stop') stopTyping(id);
  else if (event === 'msg') { fetchMessages().then(() => stopTyping(id)); if (tab === 'groups') loadGroups(); }
}
function stopTyping(id) {
  if (!live.typing[id]) return;
  clearTimeout(live.typing[id]); delete live.typing[id]; drawTyping();
}
function clearTyping() {
  Object.values(live.typing).forEach(clearTimeout);
  live.typing = {}; drawTyping();
}

/* Med pisanjem javi največ vsake 3 s, ob izpraznjenem polju takoj "stop" */
function iAmTyping(text) {
  if (!text.trim()) { if (live.sentAt) liveSend('stop'); live.sentAt = 0; return; }
  if (Date.now() - live.sentAt < 3000 || !live.joined) return;
  live.sentAt = Date.now(); liveSend('typing');
}

function drawTyping() {
  const box = document.getElementById('typing');
  if (!box) return;
  const who = Object.keys(live.typing).map(memberById).filter(Boolean);
  const key = who.map(m => m.id).join();
  if (box.dataset.who === key) return;
  const near = window.innerHeight + window.scrollY >= document.body.scrollHeight - 120;
  box.dataset.who = key;
  box.innerHTML = who.length ? `<div class="msg theirs">
    <div class="msg-av">${avatar(who[0], 'md')}</div>
    <div class="msg-body"><div class="msg-name">${esc(who.map(m => m.name).join(', '))}</div>
      <div class="bubble dots" role="img" aria-label="${esc(who.map(m => m.name).join(', '))} piše"><i></i><i></i><i></i></div></div></div>` : '';
  if (near && who.length) window.scrollTo(0, document.body.scrollHeight);
}
