/* ===== Rebirth · klepet skupine ===== */
const chat = { msgs: [], lastId: 0, groupId: null, pending: [], loading: null, tick: 0 };
const chatStash = {};
const readKey = () => 'rebirth-chat-read-' + (cloud.data ? cloud.data.group.id : '');
const lastRead = () => +localStorage.getItem(readKey()) || 0;

function resetChatIfGroupChanged() {
  const gid = cloud.data ? cloud.data.group.id : null;
  if (gid === chat.groupId) return;
  // Vsaka skupina obdrži svoja sporočila, neposlana sporočila in osnutek
  if (chat.groupId) chatStash[chat.groupId] = { msgs: chat.msgs, lastId: chat.lastId, pending: chat.pending, draftText: chat.draftText, more: chat.more };
  Object.assign(chat, chatStash[gid] || { msgs: [], lastId: 0, pending: [], draftText: '', more: false }, { groupId: gid });
}

async function fetchMessages() {
  const token = cloud.token;
  if (!inGroup() || chat.loading === token) return;
  resetChatIfGroupChanged();
  chat.loading = token;
  try {
    const fresh = await rpc('get_messages', { p_token: token, p_after_id: chat.lastId, p_limit: 200 });
    if (fresh.length && token === cloud.token) {
      if (!chat.lastId) chat.more = fresh.length >= 200; // v bazi so še starejša
      const seen = new Set(chat.msgs.map(m => m.id));
      fresh.forEach(m => { if (!seen.has(m.id)) chat.msgs.push(m); });
      chat.lastId = chat.msgs[chat.msgs.length - 1].id;
      if (tab === 'chat') { drawMessages(); markRead(); }
    }
  } catch (e) { /* tiho: naslednjič poskusimo znova */ }
  if (chat.loading === token) chat.loading = null;
  updateChatBadge();
}

/* Starejša sporočila, ko se pomakneš proti vrhu; pogled ostane na istem mestu */
async function loadOlder() {
  const token = cloud.token;
  if (tab !== 'chat' || !inGroup() || !chat.more || chat.older || !chat.msgs.length) return;
  chat.older = true;
  try {
    const old = await rpc('get_older_messages', { p_token: token, p_before_id: chat.msgs[0].id, p_limit: 100 });
    if (token === cloud.token) {
      chat.msgs = [...old, ...chat.msgs];
      chat.more = old.length >= 100;
      if (tab === 'chat') {
        const h = document.body.scrollHeight, y = window.scrollY;
        drawMessages();
        window.scrollTo(0, y + document.body.scrollHeight - h);
      }
    }
  } catch (e) { /* tiho: ob naslednjem pomiku poskusimo znova */ }
  chat.older = false;
}
window.addEventListener('scroll', () => { if (window.scrollY < 600) loadOlder(); }, { passive: true });

function markRead() {
  if (chat.lastId && document.visibilityState === 'visible') localStorage.setItem(readKey(), chat.lastId);
  updateChatBadge();
}

function updateChatBadge() {
  const b = document.getElementById('chatBadge');
  if (!b) return;
  const n = inGroup() ? chat.msgs.filter(m => m.id > lastRead() && m.member_id !== myId()).length : 0;
  const others = cloud.groups.some(groupUnread); // pika: novo v drugi skupini
  b.textContent = tab === 'chat' || !n ? '' : n > 9 ? '9+' : n;
  b.hidden = !others && (!n || tab === 'chat');
}

/* ---------- Pogled: seznam skupin ---------- */
function groupTime(iso) {
  const d = new Date(iso), l = dayLabel(d);
  return l === 'Danes' ? hhmm(d) : l === 'Včeraj' ? l : d.toLocaleDateString('sl-SI', { day: 'numeric', month: 'numeric' });
}
function viewGroups() {
  const cards = cloud.groups.map(g => {
    const l = g.last, unread = g.last_id > (+localStorage.getItem('rebirth-chat-read-' + g.id) || 0);
    return `<button class="gcard" data-enter="${g.token}">
      <span class="gcard-top"><b>${esc(g.name)}</b>${unread ? '<span class="dot" role="img" aria-label="Novo sporočilo"></span>' : ''}${CHEV}</span>
      <span class="gcard-last">${l ? `${esc(l.mine ? 'Ti' : l.who || 'Bivši član')}: ${esc(l.text)}` : 'Še ni sporočil'}</span>
      <span class="gcard-foot"><span class="avs">${(g.people || []).slice(0, 5).map(m => avatar(m)).join('')}</span>
        <small>${plural(g.members, 'član', 'člana', 'člani', 'članov')}${l ? ' · ' + groupTime(l.at) : ''}</small></span>
    </button>`;
  }).join('');
  return `<h1 class="large-title">Skupine</h1>
    <div class="gcards">${cards}
      <button class="gcard gadd" data-group="create" aria-label="Dodaj skupino"><svg viewBox="0 0 24 24"><path d="M12 4v16M4 12h16"/></svg></button>
    </div>`;
}
document.addEventListener('click', async e => {
  const add = e.target.closest('[data-group]'), card = e.target.closest('[data-enter]');
  if (add) openGroupSheet(add.dataset.group);
  if (card) {
    card.classList.add('busy');
    if (await switchGroup(card.dataset.enter) && tab === 'groups') go('chat');
    card.classList.remove('busy');
  }
});

/* ---------- Pogled: klepet ---------- */
function viewChat() {
  if (!inGroup()) return viewGroups();
  resetChatIfGroupChanged();
  return `
    ${backTo('Skupine')}
    <button class="group-head" id="openGroup"><span class="large-title">${esc(cloud.data.group.name)}</span>
      <span class="avs">${members().slice(0, 4).map(m => avatar(m)).join('')}</span>${CHEV}</button>
    ${pushInviteHTML()}
    <div id="chatList" class="chat-list"></div>
    <div id="typing"></div>
    <div class="composer" id="composer">
      <textarea id="chatInput" rows="1" maxlength="2000" placeholder="Sporočilo"></textarea>
      <button id="chatSend" aria-label="Pošlji"><svg viewBox="0 0 24 24"><path d="M12 19V5M5 12l7-7 7 7"/></svg></button>
    </div>`;
}

function dayLabel(d) {
  const day = x => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const diff = Math.round((day(new Date()) - day(d)) / 864e5);
  if (diff === 0) return 'Danes';
  if (diff === 1) return 'Včeraj';
  return d.toLocaleDateString('sl-SI', { weekday: diff < 7 ? 'long' : undefined, day: 'numeric', month: 'long' });
}
const hhmm = d => d.toLocaleTimeString('sl-SI', { hour: '2-digit', minute: '2-digit' });
const linkify = s => esc(s).replace(/https?:\/\/[^\s<]+/g, u => `<a href="${u}" target="_blank" rel="noopener">${u}</a>`);

function drawMessages() {
  const list = document.getElementById('chatList');
  if (!list) return;
  const all = [...chat.msgs, ...chat.pending];
  if (!all.length) {
    list.innerHTML = `<div class="chat-empty">Še ni sporočil.<br>Napiši prvo, npr. kam gremo naslednji mesec? 🌍</div>`;
    return;
  }
  const me = myId();
  let html = chat.more ? '<div class="chat-day">Nalagam starejša …</div>' : '', prevDay = '', prev = null;
  all.forEach((m, k) => {
    const d = new Date(m.created_at);
    const dl = dayLabel(d);
    if (dl !== prevDay) { html += `<div class="chat-day">${dl}</div>`; prevDay = dl; prev = null; }
    const next = all[k + 1];
    const sameAsPrev = prev && prev.member_id === m.member_id && d - new Date(prev.created_at) < 5 * 60e3;
    const sameAsNext = next && next.member_id === m.member_id && new Date(next.created_at) - d < 5 * 60e3
      && dayLabel(new Date(next.created_at)) === dl;
    const mine = m.member_id === me;
    const who = memberById(m.member_id);
    html += `<div class="msg ${mine ? 'mine' : 'theirs'} ${sameAsPrev ? 'cont' : ''} ${sameAsNext ? 'more' : ''} ${m.pending ? 'pending' : ''} ${m.failed ? 'failed' : ''}" ${m.failed ? `data-retry="${m.tmp}"` : ''}>
      ${!mine ? `<div class="msg-av">${sameAsNext ? '' : avatar(who, 'md')}</div>` : ''}
      <div class="msg-body">
        ${!mine && !sameAsPrev ? `<div class="msg-name">${esc(who ? who.name : 'Bivši član')}</div>` : ''}
        <div class="bubble">${linkify(m.text)}</div>
        ${!sameAsNext ? `<div class="msg-time">${m.failed ? 'Ni poslano · tapni za ponovni poskus' : m.pending ? 'Pošiljam …' : hhmm(d)}</div>` : ''}
      </div>
    </div>`;
    prev = m;
  });
  const nearBottom = window.innerHeight + window.scrollY >= document.body.scrollHeight - 120;
  list.innerHTML = html;
  if (nearBottom || drawMessages.forceScroll) { window.scrollTo(0, document.body.scrollHeight); drawMessages.forceScroll = false; }
}

/* Po render() na zavihku Klepet */
function afterChatRender() {
  if (!inGroup()) return;
  drawMessages.forceScroll = true;
  drawMessages();
  drawTyping();
  markRead();
  if (!chat.msgs.length) fetchMessages();

  const input = $('#chatInput'), send = $('#chatSend');
  const grow = () => { input.style.height = 'auto'; input.style.height = Math.min(input.scrollHeight, 120) + 'px'; send.classList.toggle('ready', !!input.value.trim()); };
  input.value = chat.draftText || '';
  grow();
  input.oninput = () => { chat.draftText = input.value; grow(); iAmTyping(input.value); };
  input.onkeydown = e => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && matchMedia('(hover: hover)').matches) { e.preventDefault(); sendMessage(); }
  };
  send.onclick = () => { sendMessage(); input.focus(); };
}

async function sendMessage(retryTmp) {
  let p;
  if (retryTmp) {
    p = chat.pending.find(x => x.tmp === retryTmp);
    if (!p) return;
    p.failed = false; p.pending = true;
  } else {
    const input = $('#chatInput');
    const text = input.value.trim();
    if (!text) return;
    input.value = ''; chat.draftText = ''; input.style.height = 'auto'; $('#chatSend').classList.remove('ready');
    p = { tmp: 't' + Date.now(), member_id: myId(), text, created_at: new Date().toISOString(), pending: true };
    chat.pending.push(p);
  }
  drawMessages.forceScroll = true;
  drawMessages();
  const gid = chat.groupId;
  live.sentAt = 0;
  try {
    const m = await rpc('send_message', { p_token: cloud.token, p_text: p.text });
    const box = gid === chat.groupId ? chat : chatStash[gid]; // medtem si lahko zamenjal skupino
    box.pending = box.pending.filter(x => x !== p);
    if (box !== chat) return;
    liveSend('msg');
    if (!chat.msgs.some(x => x.id === m.id)) chat.msgs.push(m);
    chat.msgs.sort((a, b) => a.id - b.id);
    chat.lastId = Math.max(chat.lastId, m.id);
    drawMessages(); markRead();
    fetchMessages();
  } catch (e) {
    p.pending = false; p.failed = true;
    drawMessages();
  }
}

document.addEventListener('click', e => {
  const r = e.target.closest('[data-retry]');
  if (r) sendMessage(r.dataset.retry);
});

/* Osveževanje: na odprtem klepetu vsake 3 s, sicer vsakih 15 s (za značko) */
setInterval(() => {
  if (!inGroup() || document.visibilityState !== 'visible') return;
  chat.tick++;
  if (tab === 'chat' || chat.tick % 5 === 0) fetchMessages();
}, 3000);
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'visible') { fetchMessages(); if (tab === 'chat') markRead(); }
});
