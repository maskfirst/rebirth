/* ===== Rebirth · skupina s prijatelji (Supabase) =====
   Član skupine je vezan na profil (profile.js); ključ člana (token) naprava dobi ob prijavi.
   Vse operacije gredo prek funkcij v bazi, ki ključ preverijo. */
const SB_URL = 'https://lfyuwjkamblvlvsfxeru.supabase.co';
const SB_KEY = 'sb_publishable_vRq28mglTd3eD_OrCsyOdA_c3R0MAUp'; // javni ključ, varen za aplikacijo
const GROUP_KEY = 'rebirth-group-v1';
const AV_COLORS = ['#FF9500', '#007AFF', '#34C759', '#AF52DE', '#FF2D55', '#30B0C7', '#5856D6', '#FFCC00'];
const ERRORS = {
  group_not_found: 'Skupine s to kodo ni. Preveri kodo.',
  name_required: 'Vpiši ime.',
  group_full: 'Skupina je polna (največ 20 članov).',
  invalid_token: 'Nisi več član te skupine.',
  name_taken: 'To ime je že zasedeno. Izberi drugo.',
  locked: 'Že potrjeno, zato ni več mogoče spremeniti.',
  invalid_profile: 'Profila s to kodo ni. Preveri kodo.',
};

const cloud = (() => {
  try {
    const s = JSON.parse(localStorage.getItem(GROUP_KEY));
    if (s && s.token) return { token: s.token, data: s.data || null, raw: '', groups: s.groups || [] };
  } catch (e) { /* prazno */ }
  return { token: null, data: null, raw: '', groups: [] };
})();
const inGroup = () => !!(cloud.token && cloud.data);
const persistCloud = () => cloud.token
  ? localStorage.setItem(GROUP_KEY, JSON.stringify({ token: cloud.token, data: cloud.data, groups: cloud.groups }))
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
const allMembers = () => (cloud.data && cloud.data.members) || []; // tudi tisti, ki so skupino zapustili
const members = () => allMembers().filter(m => m.active !== false);
const memberById = id => allMembers().find(m => m.id === id);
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
  const n = Math.max(1, members().length);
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
  const token = cloud.token;
  if (!token) return false;
  try {
    const data = await rpc('get_state', { p_token: token });
    if (token !== cloud.token) return false; // medtem odjavljen ali v drugi skupini
    const raw = JSON.stringify(data);
    const changed = raw !== cloud.raw;
    cloud.raw = raw;
    applyServer(data);
    persistCloud();
    liveSync();
    if (changed) liveRerender();
    return true;
  } catch (e) {
    if (token !== cloud.token) return false;
    if (e.message === 'invalid_token') { leaveGroup(); toast(ERRORS.invalid_token); }
    else if (!silent) toast(errText(e));
    return false;
  }
}

/* Ob novih podatkih osveži pogled, odprto okno pa samo, kjer je varno */
function liveRerender() {
  if (tab === 'chat') { drawMessages(); updateChatBadge(); } // ne podiraj sporočila, ki ga pišeš
  else render();
  drawProposals();
  drawWeekends();
}

/* ---------- Več skupin ---------- */
const groupUnread = g => g.token !== cloud.token && g.last_id > (+localStorage.getItem('rebirth-chat-read-' + g.id) || 0);

async function loadGroups() {
  const code = profile.code;
  if (!code) return;
  try {
    const list = await rpc('my_groups', { p_profile: code });
    if (code !== profile.code) return;
    const changed = JSON.stringify(list) !== JSON.stringify(cloud.groups);
    cloud.groups = list;
    if (changed && tab === 'groups') render();
    if (cloud.token) persistCloud();
    updateChatBadge();
  } catch (e) { /* tiho: ostane zadnji znani seznam */ }
}

let switchSeq = 0;
async function switchGroup(token) {
  if (token === cloud.token && cloud.data) return true;
  const seq = ++switchSeq, code = profile.code;
  try {
    const data = await rpc('get_state', { p_token: token });
    if (seq !== switchSeq || code !== profile.code) return false;
    cloud.token = token; cloud.raw = JSON.stringify(data);
    applyServer(data);
    persistCloud();
    liveSync();
    render();
    fetchMessages();
    return true;
  } catch (e) { toast(errText(e)); return false; }
}

/* Izhod iz trenutne skupine; če imam še katero, se odpre ta */
function leaveGroup() {
  cloud.groups = cloud.groups.filter(g => g.token !== cloud.token);
  switchSeq++;
  const next = cloud.groups[0];
  cloud.token = null; cloud.data = null; cloud.raw = '';
  persistCloud();
  if (soloTrips) { state.trips = soloTrips; soloTrips = null; }
  liveSync();
  if (tab === 'chat') go('groups'); else render();
  updateChatBadge();
  if (next) switchGroup(next.token);
}

async function enterGroup(res, migrate) {
  if (migrate) await uploadSolo(res.token);
  const ok = await switchGroup(res.token);
  await loadGroups();
  if (ok) { closeSheet(); go('chat'); toast('Dobrodošel v skupini'); }
  return ok;
}

/* Prenos obstoječega osebnega načrta v novo skupino */
async function uploadSolo(token) {
  const p = { p_token: token };
  for (let m = 0; m < 12; m++) {
    const t = personalTrips()[m];
    if (!t.done) { // še ne opravljeno: postane predlog, da se strinjajo tudi ostali
      if (t.dest) await rpc('propose', { ...p, p_month: m, p_dest_id: t.destId || ('x:' + t.dest.toLowerCase()).slice(0, 40), p_dest_name: t.dest });
      const sat = t.date && saturdayOf(t.date);
      if (sat && sat.getFullYear() === YEAR) await rpc('set_weekend', { ...p, p_sat: iso(sat), p_on: true });
    } else
      await rpc('update_trip', { ...p, p_month: m, p_dest: t.dest, p_dest_id: t.destId || '', p_date: t.date || null, p_done: t.done });
    for (const e of t.expenses)
      await rpc('add_expense', { ...p, p_month: m, p_cat: e.cat, p_amount: +e.amount, p_note: e.note || '', p_paid_by: null });
    if ((t.story || '').trim()) await rpc('save_story', { ...p, p_month: m, p_text: t.story });
  }
}

/* ---------- Shranjevanje vikenda v skupini ---------- */
async function saveGroupTrip(m, orig, d) {
  const p = { p_token: cloud.token, p_month: m };
  if (orig.done !== d.done) await rpc('set_trip_plan', { ...p, p_date: d.date || null, p_done: d.done });
  const keep = new Set(d.expenses.map(e => e.id).filter(Boolean));
  for (const e of orig.expenses) if (!keep.has(e.id)) await rpc('delete_expense', { p_token: cloud.token, p_id: e.id });
  for (const e of d.expenses) if (!e.id)
    await rpc('add_expense', { ...p, p_cat: e.cat, p_amount: +e.amount, p_note: e.note || '', p_paid_by: e.paidBy || null });
  if ((orig.story || '') !== (d.story || '')) await rpc('save_story', { ...p, p_text: d.story || '' });
}

/* ---------- Kdaj lahko? (vikend = datum sobote) ---------- */
const shiftDay = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); return x; };
function saturdays(m) {
  const out = [], d = new Date(YEAR, m, 1, 12);
  while (d.getDay() !== 6) d.setDate(d.getDate() + 1);
  for (; d.getMonth() === m; d.setDate(d.getDate() + 7)) out.push(new Date(d));
  return out;
}
/* Sobota vikenda, v katerega spada datum (petek–nedelja), sicer null */
function saturdayOf(date) {
  const d = new Date(date + 'T12:00'), n = { 5: 1, 6: 0, 0: -1 }[d.getDay()];
  return n === undefined ? null : shiftDay(d, n);
}
const tripDays = t => { const s = t.date && saturdayOf(t.date); return s ? weekendLabel(s) : fmtDate(t.date); };
/* Krogec potrditev: modro se polni, zelen je, ko so potrdili vsi */
function voteRing(k, ok = false) {
  const n = members().length, C = 2 * Math.PI * 9, full = ok || (n > 1 && k >= n);
  return `<svg class="vring ${full ? 'full' : ''}" viewBox="0 0 24 24" role="img" aria-label="${k} od ${n}"><circle cx="12" cy="12" r="9"/>${k ? `<circle class="p" cx="12" cy="12" r="9" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - Math.min(1, k / n))}"/>` : ''}</svg>`;
}
function weekendLabel(sat) {
  const a = shiftDay(sat, -1), b = shiftDay(sat, 1), mon = x => MONTHS[x.getMonth()].toLowerCase();
  return a.getMonth() === b.getMonth() ? `${a.getDate()}.–${b.getDate()}. ${mon(b)}` : `${a.getDate()}. ${mon(a)} – ${b.getDate()}. ${mon(b)}`;
}
function weekendsHTML(m) {
  const all = (cloud.data.weekends || []).filter(w => { const x = memberById(w.member_id); return x && x.active !== false; });
  const t = state.trips[m], n = members().length, day = t.date && saturdayOf(t.date);
  const rows = (t.date ? (day ? [day] : []) : saturdays(m)).map(sat => {
    const key = iso(sat), who = all.filter(w => w.sat === key).map(w => w.member_id);
    if (!t.date && iso(shiftDay(sat, 1)) < iso(new Date())) return ''; // mimo
    const mine = who.includes(myId());
    return `<div class="row day">
      <span class="row-main"><div class="row-title">${weekendLabel(sat)}</div>
        ${who.length ? `<div class="row-sub prop-sub"><span class="avs">${who.slice(0, 5).map(id => avatar(memberById(id), 'sm')).join('')}</span></div>` : ''}</span>
      ${t.date ? '<span class="picked">Potrjeno</span>' : `<button class="vote ${mine ? 'on' : ''}" data-free="${key}" aria-pressed="${mine}">${mine ? '✓ Lahko' : 'Lahko'}</button>`}
      ${voteRing(t.date ? n : who.length, !!t.date)}
    </div>`;
  }).join('');
  return rows ? `<div class="section-header">${t.date ? 'Datum' : 'Kdaj lahko?'}</div><div class="list">${rows}</div>
    ${t.date ? '' : `<p class="section-footer">${n > 1 ? 'Označi vse vikende, ko lahko greš. Prvi, ki ga označite vsi, se potrdi sam in ga ni več mogoče spremeniti.' : 'Datum se potrdi, ko se pridružijo prijatelji in ga označite vsi.'}</p>`}` : '';
}
function drawWeekends() {
  const box = document.getElementById('dayBox');
  if (!box || !draft || !inGroup()) return;
  const date = state.trips[draftIdx].date;
  if (draft.date !== date) {
    draft.date = date;
    $('#fDay').textContent = tripDays(draft) || 'Še ni izbran';
    $('#resBox').innerHTML = tripReservation(draft, draftIdx);
  }
  box.innerHTML = weekendsHTML(draftIdx);
  bindWeekends();
}
function bindWeekends() {
  document.querySelectorAll('[data-free]').forEach(b => b.onclick = async () => {
    b.disabled = true;
    const m = draftIdx;
    try {
      await rpc('set_weekend', { p_token: cloud.token, p_sat: b.dataset.free, p_on: !b.classList.contains('on') });
      await refreshGroup();
      if (state.trips[m].date) toast('Datum potrjen: ' + tripDays(state.trips[m]));
    } catch (e) { toast(errText(e)); refreshGroup({ silent: true }); }
    b.disabled = false;
  });
}

/* ---------- Predlogi: destinacija je izbrana, ko se strinjajo vsi ---------- */
const activeVotes = p => p.votes.filter(id => { const x = memberById(id); return x && x.active !== false; });
/* Predlog z največ glasovi (pri izenačenju starejši) */
const topProposal = t => (t.proposals || []).reduce((a, p) => !a || activeVotes(p).length > activeVotes(a).length ? p : a, null);
function proposalsHTML(m) {
  const t = state.trips[m], n = members().length;
  const rows = (t.proposals || []).filter(p => !t.dest || p.dest_id === t.destId).map(p => {
    const d = destById(p.dest_id), votes = activeVotes(p);
    const mine = votes.includes(myId()), chosen = !!t.dest && t.destId === p.dest_id;
    const voters = votes.slice(0, 4).map(id => avatar(memberById(id), 'sm')).join('');
    return `<div class="row prop">
      ${d ? `<span class="icon-sq prop-img ${imgAttrs(d, 'none').cls}" ${imgAttrs(d, 'none').attrs}><span class="pi-emoji">${d.emoji}</span></span>`
        : '<span class="icon-sq prop-img no-img" style="background:var(--fill2)"><span class="pi-emoji">📍</span></span>'}
      <span class="row-main">
        <div class="row-title">${esc(p.dest_name)}</div>
        <div class="row-sub prop-sub">${voters ? `<span class="avs">${voters}</span>` : ''}${d ? `<span>~${destCost(d)} €</span>` : ''}</div>
      </span>
      ${chosen ? '<span class="picked">Potrjeno</span>' : `<button class="${mine ? 'vote on' : 'pick'}" data-vote="${p.id}" aria-pressed="${mine}">${mine ? '✓ Za' : 'Strinjam se'}</button>`}
      ${voteRing(chosen ? n : votes.length, chosen)}
    </div>`;
  }).join('');
  if (t.dest) return rows ? `<div class="section-header">Destinacija</div><div class="list">${rows}</div>` : '';
  return `<div class="section-header">Predlogi skupine</div>
    <div class="list">${rows}
      <button class="row" id="goPropose"><span class="row-main" style="color:var(--blue)">Predlagaj destinacijo</span>${CHEV}</button>
      <form class="add-row" id="ownForm"><input id="ownDest" maxlength="60" autocomplete="off" enterkeyhint="send" placeholder="ali vpiši svoj kraj" aria-label="Svoj kraj"><button class="add-btn" aria-label="Predlagaj">+</button></form>
    </div>
    <p class="section-footer">${n > 1 ? 'Ko se strinjajo vsi, se predlog potrdi sam in ga ni več mogoče odstraniti. Do takrat izgine, če ni nihče več za.' : 'Predlog se potrdi, ko se pridružijo prijatelji in se strinjate vsi.'}</p>`;
}

/* Destinacije v skupini ne urejaš neposredno, zato odprto okno vedno kaže skupno stanje */
function drawProposals() {
  const box = document.getElementById('propBox');
  if (!box || !draft || !inGroup()) return;
  const own = document.getElementById('ownDest'), text = own ? own.value : '', focused = own && document.activeElement === own;
  const t = state.trips[draftIdx];
  const moved = draft.destId !== t.destId || draft.dest !== t.dest;
  draft.dest = t.dest; draft.destId = t.destId;
  box.innerHTML = proposalsHTML(draftIdx);
  if ($('#ownDest')) $('#ownDest').value = text;
  if (focused && $('#ownDest')) $('#ownDest').focus({ preventScroll: true });
  bindProposals(); hydrateImages(box);
  if (moved) {
    $('#fChosen').textContent = t.dest || 'Še ni izbrana';
    $('#resBox').innerHTML = tripReservation(draft, draftIdx);
  }
}

function bindProposals() {
  document.querySelectorAll('[data-vote]').forEach(b => b.onclick = async () => {
    b.disabled = true;
    const m = draftIdx;
    try { await rpc('toggle_vote', { p_token: cloud.token, p_proposal_id: b.dataset.vote }); await refreshGroup(); if (state.trips[m].dest) toast('Potrjeno: ' + state.trips[m].dest); }
    catch (e) { toast(e.message === 'not_found' ? 'Tega predloga ni več.' : errText(e)); refreshGroup({ silent: true }); }
    b.disabled = false;
  });
  if (!$('#ownForm')) return; // potrjeno
  $('#goPropose').onclick = () => { const m = draftIdx; closeSheet(); disc.month = m; go('discover'); };
  $('#ownForm').onsubmit = async e => {
    e.preventDefault();
    const name = $('#ownDest').value.trim();
    if (!name) return $('#ownDest').focus();
    const d = DESTINATIONS.find(x => x.name.toLowerCase() === name.toLowerCase());
    $('#ownDest').value = '';
    if (!await propose(draftIdx, d ? d.id : ('x:' + name.toLowerCase()).slice(0, 40), d ? d.name : name) && $('#ownDest')) $('#ownDest').value = name;
  };
}

async function propose(m, id, name) {
  try {
    await rpc('propose', { p_token: cloud.token, p_month: m, p_dest_id: id, p_dest_name: name });
    await refreshGroup();
    toast(state.trips[m].dest && state.trips[m].destId === id ? 'Potrjeno: ' + name : `Predlagano za ${MONTHS[m].toLowerCase()}`);
    return true;
  } catch (e) { toast(errText(e)); return false; }
}
async function proposeDest(d, m, btn) {
  btn.disabled = true;
  const ok = await propose(m, d.id, d.name);
  if (!btn.isConnected) return; // medtem je odprto že drugo okno
  if (ok) closeSheet(); else btn.disabled = false;
}

/* ---------- Poravnava: kdo komu dolguje ---------- */
function settlement() {
  // Kdor je skupino zapustil, šteje le, če je kaj plačal
  const payers = new Set(state.trips.flatMap(t => t.expenses.map(e => e.paidBy)));
  const ms = allMembers().filter(m => m.active !== false || payers.has(m.id));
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
  return { ms, paid, moves };
}

function settlementHTML() {
  const { ms, paid, moves } = settlement();
  const any = Object.values(paid).some(v => v > 0);
  if (!any) return '';
  const paidRows = ms.map(m => `<div class="row">${avatar(m)}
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

document.addEventListener('click', e => { if (e.target.closest('#openGroup')) openGroupSheet(); });

/* ---------- Okno skupine ---------- */
let groupMode = 'create', groupForm = false; // groupForm = dodajam še eno skupino

function openGroupSheet(mode, code) {
  if (mode) groupMode = mode;
  groupForm = !!mode;
  renderGroupSheet(code);
  const sh = $('#sheet');
  sh.querySelector('.sheet-body').scrollTop = 0;
  $('#backdrop').classList.add('open');
  sh.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function renderGroupSheet(prefillCode = '') {
  const sh = $('#sheet');
  if (inGroup() && !groupForm) {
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

        <div class="section-header"></div>
        <div class="list"><button class="row danger" id="leaveGroup">Zapusti skupino</button></div>
        <p class="section-footer">${members().length > 1 ? 'Tvoji stroški, zgodbe in sporočila ostanejo v skupini. S kodo se lahko kadarkoli vrneš.' : 'Si edini član. Ko odideš, se skupina z vso vsebino dokončno izbriše.'}</p>
      </div>`;
    $('#cancel').onclick = closeSheet;
    $('#shareInvite').onclick = () => shareInvite(g);
    $('#leaveGroup').onclick = async () => {
      const token = cloud.token;
      await refreshGroup({ silent: true }); // morda je medtem kdo prišel ali odšel
      if (token !== cloud.token) return closeSheet();
      const last = members().length < 2;
      if (!confirm(last ? `Si edini član skupine "${g.name}". Če odideš, se skupina s sporočili, stroški in zgodbami dokončno izbriše. Nadaljujem?`
        : `Zapustiš skupino "${g.name}"? Koda za vrnitev: ${g.code}`)) return;
      try { await rpc('group_leave', { p_token: token }); closeSheet(); leaveGroup(); toast(last ? 'Skupina izbrisana' : 'Skupina zapuščena'); }
      catch (e) { toast(errText(e)); }
    };
    return;
  }

  const create = groupMode === 'create';
  const hasLocal = personalTrips().some(t => t.dest || t.expenses.length || (t.story || '').trim());
  sh.innerHTML = `
    <div class="grabber"></div>
    <div class="sheet-nav"><button class="btn-l" id="cancel">Prekliči</button><h2></h2><span></span></div>
    <div class="sheet-body">
      <h1 class="large-title">${create ? 'Nova skupina' : 'Pridruži se'}</h1>
      <div class="segmented gseg">
        <button data-gm="create" class="${create ? 'active' : ''}">Ustvari</button>
        <button data-gm="join" class="${create ? '' : 'active'}">Imam kodo</button>
      </div>
      <form id="gForm">
        ${create ? `
        <label class="gcard gnew">
          <input id="gName" class="gnew-name" placeholder="Ime skupine" aria-label="Ime skupine" maxlength="60" autocomplete="off" enterkeyhint="done">
          <span class="gcard-foot"><span class="avs">${avatar({ name: profile.name || '?', color: 0 })}</span><small>1 član</small></span>
        </label>
        ${hasLocal ? `<label class="gcard gopt"><span><b>Prenesi moj načrt</b><small>Vikendi, stroški in zgodbe</small></span>
          <input type="checkbox" class="ios-toggle" id="gMigrate" ${inGroup() ? '' : 'checked'}></label>` : ''}` : `
        <label class="gcard gnew gjoin">
          <span class="gcode" id="gBoxes" aria-hidden="true">${'<i></i>'.repeat(6)}</span>
          <input id="gCode" aria-label="Koda skupine, 6 znakov" autocapitalize="characters" autocomplete="off" autocorrect="off" spellcheck="false" enterkeyhint="done" value="${esc(prefillCode)}">
          <small role="status">Kodo ti pošlje prijatelj</small>
        </label>`}
        <button class="big-btn gbtn" id="gGo">${create ? 'Ustvari skupino' : 'Pridruži se'}</button>
      </form>
    </div>`;

  const btn = $('#gGo'), input = create ? $('#gName') : $('#gCode'), label = btn.textContent;
  const ready = () => create ? !!input.value.trim() : input.value.length === 6;
  const draw = () => {
    if (!create) {
      const v = cleanCode(input.value).slice(0, 6);
      if (v !== input.value) input.value = v;
      [...$('#gBoxes').children].forEach((b, k) => { b.textContent = v[k] || ''; b.classList.toggle('on', k === Math.min(v.length, 5)); });
    }
    btn.disabled = !ready();
  };
  input.oninput = draw;
  draw();
  $('#cancel').onclick = closeSheet;
  sh.querySelectorAll('[data-gm]').forEach(b => b.onclick = () => { groupMode = b.dataset.gm; renderGroupSheet(); });
  $('#gForm').onsubmit = async e => {
    e.preventDefault();
    if (btn.disabled) return;
    btn.disabled = true; btn.textContent = 'Povezujem …';
    input.blur();
    try {
      if (create) {
        const migrate = !!($('#gMigrate') && $('#gMigrate').checked);
        const lim = state.limit || DEFAULT_LIMIT;
        const res = await rpc('group_create', { p_profile: profile.code, p_group_name: input.value.trim() });
        if (lim !== DEFAULT_LIMIT) await rpc('group_set_limit', { p_token: res.token, p_limit: lim }).catch(() => {}); // skupina začne z mojim proračunom
        if (await enterGroup(res, migrate)) openGroupSheet(); // takoj pokaži kodo za povabilo
      } else await enterGroup(await rpc('group_join', { p_profile: profile.code, p_code: input.value }), false);
    } catch (err) {
      if (create) toast(errText(err)); else $('.gjoin small').textContent = errText(err);
      btn.disabled = false; btn.textContent = label;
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
  pendingJoin = cleanCode(h.get('join') || '').slice(0, 6);
  history.replaceState(null, '', location.pathname + location.search);

  if (!profile.code) {
    cloud.token = null; cloud.data = null; cloud.groups = []; persistCloud(); // članstva izpred profilov ne veljajo več
    showAuth('new');
  } else {
    if (cloud.token && cloud.data) { applyServer(cloud.data); liveSync(); } // takoj iz predpomnilnika, nato osveži
    enterApp();
    if (h.get('go')) openFromNote(h.get('go'), h.get('g'), h.get('m') || '');
    syncProfile();
    pushSync();
    clearNotes();
    if (cloud.token) refreshGroup({ silent: !!cloud.data }).then(ok => { if (ok) fetchMessages(); });
  }

  setInterval(() => { if (cloud.token && document.visibilityState === 'visible') refreshGroup({ silent: true }); }, 15000);
  setInterval(() => { if ((cloud.groups.length > 1 || tab === 'groups') && document.visibilityState === 'visible') loadGroups(); }, 10000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    if (cloud.groups.length > 1) loadGroups();
    if (cloud.token) refreshGroup({ silent: true });
  });
}
