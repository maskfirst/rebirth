/* ===== Rebirth · skupina s prijatelji (Supabase) =====
   Vsak član ima osebni ključ (token), shranjen samo na njegovi napravi.
   Vse operacije gredo prek funkcij v bazi, ki ključ preverijo. */
const SB_URL = 'https://lfyuwjkamblvlvsfxeru.supabase.co';
const SB_KEY = 'sb_publishable_vRq28mglTd3eD_OrCsyOdA_c3R0MAUp'; // javni ključ, varen za aplikacijo
const GROUP_KEY = 'rebirth-group-v1';
const AV_COLORS = ['#FF9500', '#007AFF', '#34C759', '#AF52DE', '#FF2D55', '#30B0C7', '#5856D6', '#FFCC00'];
const ERRORS = {
  group_not_found: 'Skupine s to kodo ni. Preveri kodo.',
  name_required: 'Vpiši ime.',
  group_full: 'Skupina je polna (največ 20 članov).',
  invalid_token: 'Ta naprava ni več povezana s skupino.',
};

const cloud = (() => {
  try {
    const s = JSON.parse(localStorage.getItem(GROUP_KEY));
    if (s && s.token) return { token: s.token, data: s.data || null, raw: '' };
  } catch (e) { /* prazno */ }
  return { token: null, data: null, raw: '' };
})();
const inGroup = () => !!(cloud.token && cloud.data);
const persistCloud = () => cloud.token
  ? localStorage.setItem(GROUP_KEY, JSON.stringify({ token: cloud.token, data: cloud.data }))
  : localStorage.removeItem(GROUP_KEY);

async function rpc(fn, args = {}) {
  let r;
  try {
    r = await fetch(`${SB_URL}/rest/v1/rpc/${fn}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', apikey: SB_KEY },
      body: JSON.stringify(args),
    });
  } catch (e) { throw new Error('offline'); }
  const text = await r.text();
  const body = text ? JSON.parse(text) : null;
  if (!r.ok) throw new Error((body && body.message) || r.statusText);
  return body;
}
const errText = e => ERRORS[e.message] || (e.message === 'offline' ? 'Ni internetne povezave.' : 'Napaka: ' + e.message);

/* ---------- Člani ---------- */
const members = () => (cloud.data && cloud.data.members) || [];
const memberById = id => members().find(m => m.id === id);
const myId = () => cloud.data && cloud.data.me;
function avatar(m, cls = '') {
  if (!m) return `<span class="av ${cls}" style="background:var(--label3)">?</span>`;
  return `<span class="av ${cls}" style="background:${AV_COLORS[m.color % AV_COLORS.length]}" title="${esc(m.name)}">${esc(m.name.trim()[0].toUpperCase())}</span>`;
}
const memberName = id => { const m = memberById(id); return m ? (m.id === myId() ? 'Ti' : m.name) : 'Bivši član'; };

/* ---------- Strežnik → lokalno stanje ---------- */
function applyServer(data) {
  cloud.data = data;
  if (!soloTrips) soloTrips = state.trips;
  const n = Math.max(1, data.members.length);
  state.trips = Array.from({ length: 12 }, (_, m) => {
    const t = data.trips.find(x => x.month === m) || {};
    const mine = data.stories.find(s => s.month === m && s.member_id === data.me);
    return {
      dest: t.dest || '', destId: t.dest_id || '', date: t.date || '', done: !!t.done, people: n,
      expenses: data.expenses.filter(e => e.month === m)
        .map(e => ({ id: e.id, cat: e.cat, amount: +e.amount, note: e.note || '', paidBy: e.paid_by })),
      stories: data.stories.filter(s => s.month === m).map(s => ({ memberId: s.member_id, text: s.text })),
      story: mine ? mine.text : '',
      proposals: data.proposals.filter(p => p.month === m).sort((a, b) => b.votes.length - a.votes.length),
    };
  });
}

async function refreshGroup({ silent = false } = {}) {
  if (!cloud.token) return false;
  try {
    const data = await rpc('get_state', { p_token: cloud.token });
    const raw = JSON.stringify(data);
    const changed = raw !== cloud.raw;
    cloud.raw = raw;
    applyServer(data);
    persistCloud();
    if (changed) liveRerender();
    return true;
  } catch (e) {
    if (e.message === 'invalid_token') { leaveGroup(); toast(ERRORS.invalid_token); }
    else if (!silent) toast(errText(e));
    return false;
  }
}

/* Ob novih podatkih osveži pogled, odprto okno pa samo, kjer je varno */
function liveRerender() {
  if (tab === 'chat') { drawMessages(); updateChatBadge(); } // ne podiraj sporočila, ki ga pišeš
  else render();
  const box = document.getElementById('propBox');
  if (box && draft) { box.innerHTML = proposalsHTML(draftIdx); bindProposals(); hydrateImages(box); }
}

function leaveGroup() {
  cloud.token = null; cloud.data = null; cloud.raw = '';
  persistCloud();
  if (soloTrips) { state.trips = soloTrips; soloTrips = null; }
  render();
}

async function enterGroup(res, migrate) {
  cloud.token = res.token;
  persistCloud();
  if (migrate) await uploadSolo();
  const ok = await refreshGroup();
  if (ok) { closeSheet(); tab = 'year'; render(); toast('Dobrodošel v skupini'); }
}

/* Prenos obstoječega osebnega načrta v novo skupino */
async function uploadSolo() {
  const p = { p_token: cloud.token };
  for (let m = 0; m < 12; m++) {
    const t = state.trips[m];
    if (t.dest || t.date || t.done)
      await rpc('update_trip', { ...p, p_month: m, p_dest: t.dest, p_dest_id: t.destId || '', p_date: t.date || null, p_done: t.done });
    for (const e of t.expenses)
      await rpc('add_expense', { ...p, p_month: m, p_cat: e.cat, p_amount: +e.amount, p_note: e.note || '', p_paid_by: null });
    if ((t.story || '').trim()) await rpc('save_story', { ...p, p_month: m, p_text: t.story });
  }
}

/* ---------- Shranjevanje vikenda v skupini ---------- */
async function saveGroupTrip(m, orig, d) {
  const p = { p_token: cloud.token, p_month: m };
  if (orig.dest !== d.dest || orig.destId !== d.destId || orig.date !== d.date || orig.done !== d.done)
    await rpc('update_trip', { ...p, p_dest: d.dest, p_dest_id: d.destId || '', p_date: d.date || null, p_done: d.done });
  const keep = new Set(d.expenses.map(e => e.id).filter(Boolean));
  for (const e of orig.expenses) if (!keep.has(e.id)) await rpc('delete_expense', { p_token: cloud.token, p_id: e.id });
  for (const e of d.expenses) if (!e.id)
    await rpc('add_expense', { ...p, p_cat: e.cat, p_amount: +e.amount, p_note: e.note || '', p_paid_by: e.paidBy || null });
  if ((orig.story || '') !== (d.story || '')) await rpc('save_story', { ...p, p_text: d.story || '' });
}

/* ---------- Predlogi in glasovanje (v urejanju vikenda) ---------- */
function proposalsHTML(m) {
  const t = state.trips[m];
  const rows = (t.proposals || []).map(p => {
    const d = destById(p.dest_id);
    const mine = p.votes.includes(myId());
    const chosen = draft ? draft.destId === p.dest_id : t.destId === p.dest_id;
    const voters = p.votes.map(id => avatar(memberById(id), 'sm')).join('');
    return `<div class="row prop">
      ${d ? `<span class="icon-sq prop-img ${imgAttrs(d, 'none').cls}" ${imgAttrs(d, 'none').attrs}><span class="pi-emoji">${d.emoji}</span></span>`
        : '<span class="icon-sq prop-img no-img" style="background:var(--fill2)"><span class="pi-emoji">📍</span></span>'}
      <span class="row-main">
        <div class="row-title">${esc(p.dest_name)}</div>
        <div class="row-sub prop-sub"><span class="avs">${voters}</span>${esc(memberName(p.proposed_by))} predlaga${d ? ' · ~' + destCost(d) + ' €' : ''}</div>
      </span>
      <button class="vote ${mine ? 'on' : ''}" data-vote="${p.id}" aria-label="Glasuj">👍 ${p.votes.length}</button>
      ${chosen ? '<span class="picked">Izbrano</span>' : `<button class="pick" data-pick="${p.id}">Izberi</button>`}
    </div>`;
  }).join('');
  return `<div class="section-header">Predlogi skupine</div>
    ${rows ? `<div class="list">${rows}</div>` : ''}
    <p class="section-footer">${rows ? 'Glasuj s 👍, ko se dogovorite, pritisni Izberi.' : 'Še ni predlogov.'}
      <button class="link" id="goPropose">Predlagaj destinacijo</button></p>`;
}

function bindProposals() {
  document.querySelectorAll('[data-vote]').forEach(b => b.onclick = async () => {
    b.disabled = true;
    try { await rpc('toggle_vote', { p_token: cloud.token, p_proposal_id: b.dataset.vote }); await refreshGroup(); }
    catch (e) { toast(errText(e)); b.disabled = false; }
  });
  document.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => {
    const p = state.trips[draftIdx].proposals.find(x => x.id === b.dataset.pick);
    const d = destById(p.dest_id);
    draft.dest = p.dest_name; draft.destId = p.dest_id;
    if (!draft.date && d) draft.date = weekendFor(draftIdx, d.nights, '').ci;
    $('#fDest').value = draft.dest; $('#fDate').value = draft.date;
    $('#resBox').innerHTML = tripReservation(draft, draftIdx);
    $('#propBox').innerHTML = proposalsHTML(draftIdx); bindProposals(); hydrateImages($('#propBox'));
    toast('Izbrano. Pritisni Shrani.');
  });
  const gp = document.getElementById('goPropose');
  if (gp) gp.onclick = () => { const m = draftIdx; closeSheet(); disc.month = m; tab = 'discover'; window.scrollTo(0, 0); render(); };
}

async function proposeDest(d, m) {
  try {
    await rpc('propose', { p_token: cloud.token, p_month: m, p_dest_id: d.id, p_dest_name: d.name });
    await refreshGroup();
    closeSheet();
    toast(`Predlagano za ${MONTHS[m].toLowerCase()} 👍`);
  } catch (e) { toast(errText(e)); }
}

/* ---------- Poravnava: kdo komu dolguje ---------- */
function settlement() {
  const ms = members();
  const bal = Object.fromEntries(ms.map(m => [m.id, 0]));
  const paid = Object.fromEntries(ms.map(m => [m.id, 0]));
  state.trips.forEach(t => {
    const sum = t.expenses.reduce((a, e) => a + e.amount, 0);
    if (!sum) return;
    ms.forEach(m => { bal[m.id] -= sum / ms.length; });
    t.expenses.forEach(e => { if (e.paidBy in bal) { bal[e.paidBy] += e.amount; paid[e.paidBy] += e.amount; } });
  });
  const debt = ms.map(m => ({ id: m.id, v: -bal[m.id] })).filter(x => x.v > 0.005).sort((a, b) => b.v - a.v);
  const cred = ms.map(m => ({ id: m.id, v: bal[m.id] })).filter(x => x.v > 0.005).sort((a, b) => b.v - a.v);
  const moves = [];
  let i = 0, j = 0;
  while (i < debt.length && j < cred.length) {
    const x = Math.min(debt[i].v, cred[j].v);
    moves.push({ from: debt[i].id, to: cred[j].id, amount: x });
    debt[i].v -= x; cred[j].v -= x;
    if (debt[i].v < 0.005) i++;
    if (cred[j].v < 0.005) j++;
  }
  return { paid, moves };
}

function settlementHTML() {
  const { paid, moves } = settlement();
  const any = Object.values(paid).some(v => v > 0);
  if (!any) return '';
  const paidRows = members().map(m => `<div class="row">${avatar(m)}
      <span class="row-main">${esc(memberName(m.id))}</span><span class="row-trail">plačal ${eur(paid[m.id])}</span></div>`).join('');
  const moveRows = moves.length ? moves.map(x => `<div class="row">
      ${avatar(memberById(x.from))}<span class="arrow">→</span>${avatar(memberById(x.to))}
      <span class="row-main">${esc(memberName(x.from))} → ${esc(memberName(x.to))}</span>
      <span class="row-trail"><b style="color:var(--label)">${eur(x.amount)}</b></span></div>`).join('')
    : `<div class="row"><span class="row-main">Vsi ste poravnani 🎉</span></div>`;
  return `
    <div class="section-header">Kdo komu dolguje</div>
    <div class="list settle">${moveRows}</div>
    <p class="section-footer">Stroški se delijo enako med vse člane skupine.</p>
    <div class="section-header">Kdo je plačal</div>
    <div class="list settle">${paidRows}</div>`;
}

/* ---------- Vrstica skupine na zavihku Leto ---------- */
function groupRowHTML() {
  if (!inGroup()) return `
    <div class="list with-icons group-row">
      <button class="row" id="openGroup">
        <span class="icon-sq emoji" style="background:var(--indigo)">👥</span>
        <span class="row-main"><div class="row-title">Skupina s prijatelji</div><div class="row-sub">Načrtujte leto skupaj, glasujte, delite stroške</div></span>
        <span class="row-trail"><span class="pill blue">Začni</span></span>
      </button>
    </div>`;
  const g = cloud.data.group;
  return `
    <div class="list group-row">
      <button class="row" id="openGroup">
        <span class="avs lg">${members().slice(0, 5).map(m => avatar(m)).join('')}</span>
        <span class="row-main"><div class="row-title">${esc(g.name)}</div><div class="row-sub">${members().length} ${members().length === 1 ? 'član' : members().length === 2 ? 'člana' : members().length < 5 ? 'člani' : 'članov'} · koda ${esc(g.code)}</div></span>
        <span class="row-trail">${CHEV}</span>
      </button>
    </div>`;
}

document.addEventListener('click', e => { if (e.target.closest('#openGroup')) openGroupSheet(); });

/* ---------- Okno skupine ---------- */
let groupMode = 'create';

function openGroupSheet(mode, code) {
  if (mode) groupMode = mode;
  renderGroupSheet(code);
  const sh = $('#sheet');
  sh.querySelector('.sheet-body').scrollTop = 0;
  $('#backdrop').classList.add('open');
  sh.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function renderGroupSheet(prefillCode = '') {
  const sh = $('#sheet');
  if (inGroup()) {
    const g = cloud.data.group;
    const rows = members().map(m => `<div class="row">${avatar(m)}<span class="row-main">${esc(m.name)}</span>
      ${m.id === myId() ? '<span class="pill">Ti</span>' : ''}</div>`).join('');
    sh.innerHTML = `
      <div class="grabber"></div>
      <div class="sheet-nav"><span></span><h2>Skupina</h2><button class="btn-r" id="cancel">Končano</button></div>
      <div class="sheet-body">
        <div class="card invite">
          <div class="invite-name">${esc(g.name)}</div>
          <small>Koda za povabilo</small>
          <div class="invite-code">${esc(g.code)}</div>
          <button class="big-btn" id="shareInvite">Povabi prijatelje</button>
        </div>
        <div class="section-header">Člani · ${members().length}</div>
        <div class="list settle">${rows}</div>

        <div class="section-header">Ta naprava</div>
        <div class="list">
          <button class="row" id="copyMyLink"><span class="row-main"><div class="row-title" style="color:var(--blue)">Prijava na drugi napravi</div>
            <div class="row-sub">Kopira tvojo osebno povezavo</div></span></button>
          <button class="row danger" id="leaveGroup">Odjavi to napravo iz skupine</button>
        </div>
        <p class="section-footer">Osebne povezave ne deli z drugimi: z njo se lahko kdorkoli prijavi kot ti. Za povabilo uporabi kodo.</p>
      </div>`;
    $('#cancel').onclick = closeSheet;
    $('#shareInvite').onclick = () => shareInvite(g);
    $('#copyMyLink').onclick = () => copyText(`${appBase()}#t=${cloud.token}`, 'Osebna povezava kopirana');
    $('#leaveGroup').onclick = () => {
      if (confirm('Odjavim to napravo? Skupina in podatki ostanejo, ponovno se lahko pridružiš s kodo (kot nov član) ali z osebno povezavo.')) {
        closeSheet(); leaveGroup(); toast('Naprava odjavljena');
      }
    };
    return;
  }

  const hasLocal = state.trips.some(t => t.dest || t.expenses.length || (t.story || '').trim());
  sh.innerHTML = `
    <div class="grabber"></div>
    <div class="sheet-nav"><button class="btn-l" id="cancel">Prekliči</button><h2>Skupina</h2><span></span></div>
    <div class="sheet-body">
      <div class="group-hero">
        <div class="group-hero-emoji">👥</div>
        <h3>Leto zgodb, skupaj</h3>
        <p>En skupen načrt za vse: glasujte za destinacije, beležite, kdo je kaj plačal, in pišite zgodbe.</p>
      </div>
      <div class="segmented">
        <button data-gm="create" class="${groupMode === 'create' ? 'active' : ''}">Ustvari skupino</button>
        <button data-gm="join" class="${groupMode === 'join' ? 'active' : ''}">Pridruži se</button>
      </div>
      ${groupMode === 'create' ? `
        <div class="list">
          <div class="row field"><label>Ime skupine</label><input id="gName" placeholder="npr. Ekipa 2027" maxlength="60"></div>
          <div class="row field"><label>Tvoje ime</label><input id="gMe" placeholder="npr. Julijan" maxlength="40" value="${esc(localStorage.getItem('rebirth-name') || '')}"></div>
          ${hasLocal ? `<div class="row"><span class="row-main">Prenesi moj obstoječi načrt</span><input type="checkbox" class="ios-toggle" id="gMigrate" checked></div>` : ''}
        </div>
        <button class="big-btn" id="gGo">Ustvari skupino</button>
        <p class="section-footer">Dobil boš 6-mestno kodo, ki jo pošlješ prijateljem.</p>` : `
        <div class="list">
          <div class="row field"><label>Koda</label><input id="gCode" placeholder="ABC234" maxlength="6" autocapitalize="characters" value="${esc(prefillCode)}" style="text-transform:uppercase;letter-spacing:2px"></div>
          <div class="row field"><label>Tvoje ime</label><input id="gMe" placeholder="npr. Julijan" maxlength="40" value="${esc(localStorage.getItem('rebirth-name') || '')}"></div>
        </div>
        <button class="big-btn" id="gGo">Pridruži se</button>
        <p class="section-footer">Kodo dobiš od prijatelja, ki je ustvaril skupino.${hasLocal ? ' Tvoj osebni načrt ostane shranjen na tej napravi.' : ''}</p>`}
    </div>`;

  $('#cancel').onclick = closeSheet;
  sh.querySelectorAll('[data-gm]').forEach(b => b.onclick = () => { groupMode = b.dataset.gm; renderGroupSheet(); });
  $('#gGo').onclick = async () => {
    const me = $('#gMe').value.trim();
    if (!me) return $('#gMe').focus();
    localStorage.setItem('rebirth-name', me);
    const btn = $('#gGo'); btn.disabled = true; btn.textContent = 'Povezujem …';
    try {
      if (groupMode === 'create') {
        const name = $('#gName').value.trim();
        if (!name) { btn.disabled = false; btn.textContent = 'Ustvari skupino'; return $('#gName').focus(); }
        const migrate = !!($('#gMigrate') && $('#gMigrate').checked);
        await enterGroup(await rpc('create_group', { p_group_name: name, p_member_name: me }), migrate);
      } else {
        const code = $('#gCode').value.trim().toUpperCase();
        if (code.length !== 6) { btn.disabled = false; btn.textContent = 'Pridruži se'; return $('#gCode').focus(); }
        await enterGroup(await rpc('join_group', { p_code: code, p_member_name: me }), false);
      }
    } catch (e) {
      toast(errText(e));
      btn.disabled = false; btn.textContent = groupMode === 'create' ? 'Ustvari skupino' : 'Pridruži se';
    }
  };
}

const appBase = () => location.origin + location.pathname;

async function shareInvite(g) {
  const url = `${appBase()}#join=${g.code}`;
  const text = `Pridruži se skupini "${g.name}" v aplikaciji Rebirth 🌍\nKoda: ${g.code}`;
  if (navigator.share) {
    try { await navigator.share({ title: 'Rebirth', text, url }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  copyText(`${text}\n${url}`, 'Povabilo kopirano');
}

async function copyText(text, msg) {
  try { await navigator.clipboard.writeText(text); toast(msg); }
  catch (e) { prompt('Kopiraj:', text); }
}

/* ---------- Zagon ---------- */
async function startApp() {
  const h = new URLSearchParams(location.hash.slice(1));
  if (h.get('t')) { cloud.token = h.get('t'); cloud.data = null; persistCloud(); }
  history.replaceState(null, '', location.pathname + location.search);

  if (cloud.token && cloud.data) applyServer(cloud.data); // takoj iz predpomnilnika, nato osveži
  render();
  if (cloud.token) refreshGroup({ silent: !!cloud.data }).then(ok => { if (ok) fetchMessages(); });

  if (h.get('join') && !inGroup()) openGroupSheet('join', h.get('join').toUpperCase().slice(0, 6));
  prefetchImages();

  setInterval(() => { if (cloud.token && document.visibilityState === 'visible') refreshGroup({ silent: true }); }, 15000);
  document.addEventListener('visibilitychange', () => {
    if (cloud.token && document.visibilityState === 'visible') refreshGroup({ silent: true });
  });
}
