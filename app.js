/* ===== Rebirth · osnovna logika ===== */
const YEAR = 2027;
const DEFAULT_LIMIT = 250; // € na osebo na vikend, spremeni se v Proračunu
const STORE_KEY = 'rebirth-v1';

const MONTHS = ['Januar', 'Februar', 'Marec', 'April', 'Maj', 'Junij', 'Julij', 'Avgust', 'September', 'Oktober', 'November', 'December'];
const MONTH_COLORS = ['--blue', '--indigo', '--teal', '--green', '--green', '--orange', '--red', '--pink', '--orange', '--purple', '--indigo', '--blue'];
const CATS = [
  { id: 'travel', name: 'Prevoz', emoji: '🚆', color: '--blue', hint: 'npr. gorivo, vinjeta' },
  { id: 'sleep', name: 'Prenočišče', emoji: '🛏️', color: '--indigo', hint: 'npr. Booking, Hotel Plaza' },
  { id: 'food', name: 'Hrana', emoji: '🍝', color: '--orange', hint: 'npr. večerja, Pizzeria Roma' },
  { id: 'fun', name: 'Aktivnosti', emoji: '🎟️', color: '--pink', hint: 'npr. vstopnice za muzej' },
  { id: 'other', name: 'Drugo', emoji: '✨', color: '--teal', hint: 'npr. spominki' },
];
const cat = id => CATS.find(c => c.id === id) || CATS[4];

/* ---------- Stanje ---------- */
const blankTrip = () => ({ dest: '', destId: '', date: '', people: 1, expenses: [], story: '', done: false });
function load() {
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY));
    if (s && Array.isArray(s.trips) && s.trips.length === 12) return s;
  } catch (e) { /* prazno */ }
  return { trips: Array.from({ length: 12 }, blankTrip) };
}
const state = load();
// V skupini so state.trips podatki skupine; osebni načrt počaka v soloTrips.
let soloTrips = null;
const save = () => localStorage.setItem(STORE_KEY, JSON.stringify({ ...state, trips: soloTrips || state.trips }));
const limit = () => (inGroup() ? cloud.data.group.limit : state.limit) || DEFAULT_LIMIT;
const savePlan = () => { save(); planChanged(); }; // osebni načrt gre tudi v profil

/* ---------- Pomočniki ---------- */
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const eur = n => (Math.round(n * 100) / 100).toLocaleString('sl-SI', { maximumFractionDigits: 2 }) + ' €';
const eur0 = n => Math.round(n).toLocaleString('sl-SI') + ' €';
const total = t => t.expenses.reduce((a, e) => a + (+e.amount || 0), 0);
const perPerson = t => total(t) / Math.max(1, t.people);
const fmtDate = d => d ? new Date(d + 'T12:00').toLocaleDateString('sl-SI', { day: 'numeric', month: 'long' }) : '';
const color = v => `var(${v})`;
const CHEV = '<svg class="chev" viewBox="0 0 8 14"><path d="M1 1l6 6-6 6"/></svg>';
const CHECK = '<span class="check"><svg viewBox="0 0 12 12"><path d="M2 6.5l2.5 2.5L10 3"/></svg></span>';

/* ---------- Navigacija ----------
   Trije zavihki; Vikendi, Proračun in Zgodbe so podstrani Domov (delujeta tudi gumb in poteg nazaj). */
const TITLES = { home: 'Leto ' + YEAR, discover: 'Odkrij', groups: 'Skupine', chat: 'Skupina', year: 'Moji vikendi', budget: 'Proračun', stories: 'Zgodbe' };
const PARENT = { year: 'home', budget: 'home', stories: 'home', chat: 'groups' };
const SUBS = Object.keys(PARENT);
let tab = 'home', popTarget = null;

function show(t) { tab = t; window.scrollTo(0, 0); render(); }
function go(t) {
  const from = SUBS.includes(tab), to = SUBS.includes(t);
  if (from && !to) { popTarget = t; history.back(); return; }
  if (!from && to) history.pushState({ sub: true }, '');
  show(t);
}
window.addEventListener('popstate', () => {
  const t = popTarget || PARENT[tab] || 'home';
  popTarget = null;
  if (!SUBS.includes(tab)) return;
  if ($('#sheet').classList.contains('open')) closeSheet();
  show(t);
});

function render() {
  const v = $('#view');
  v.style.animation = 'none'; v.offsetHeight; v.style.animation = '';
  v.innerHTML = ({ home: viewHome, year: viewYear, discover: viewDiscover, groups: viewGroups, chat: viewChat, budget: viewBudget, stories: viewStories })[tab]();
  $('#navTitle').textContent = tab === 'chat' && inGroup() ? cloud.data.group.name : TITLES[tab];
  const active = PARENT[tab] || tab;
  document.querySelectorAll('.tabbar button').forEach(b => b.classList.toggle('active', b.dataset.tab === active));
  document.body.classList.toggle('chat-mode', tab === 'chat' && inGroup());
  hydrateImages(v);
  if (tab === 'chat') afterChatRender();
  if (tab === 'groups') loadGroups();
  updateChatBadge();
}

document.querySelectorAll('.tabbar button').forEach(b => b.addEventListener('click', () => {
  if (tab === b.dataset.tab) return window.scrollTo({ top: 0, behavior: 'smooth' });
  go(b.dataset.tab);
}));

window.addEventListener('scroll', () => $('#navbar').classList.toggle('scrolled', window.scrollY > 36), { passive: true });

/* ---------- Pogled: Domov ---------- */
const nextIdx = () => { const i = state.trips.findIndex(t => t.dest && !t.done); return i >= 0 ? i : Math.max(0, state.trips.findIndex(t => !t.done)); };
const plural = (n, a, b, c, d) => `${n} ${n === 1 ? a : n === 2 ? b : n === 3 || n === 4 ? c : d}`;
const spentAll = () => state.trips.reduce((a, t) => a + perPerson(t), 0);
const backTo = name => `<button class="back" data-back><svg viewBox="0 0 12 20"><path d="M10 2L2 10l8 8"/></svg>${name}</button>`;
const backBtn = backTo('Domov');

function heroHTML() {
  if (state.trips.every(t => t.done)) return `
    <button class="feature" data-go="stories" style="background:linear-gradient(135deg, var(--pink), var(--orange))">
      <span class="feature-eyebrow">12 od 12</span><span class="feature-title">Leto popolnih zgodb 🎉</span></button>`;
  const i = nextIdx(), t = state.trips[i], prop = !t.dest && topProposal(t);
  const d = t.dest ? destById(t.destId) : prop ? destById(prop.dest_id) : featuredFor(i);
  const name = t.dest || (prop ? prop.dest_name : d ? d.name : 'Izberi destinacijo');
  const eyebrow = t.dest ? `Naslednja pot · ${(inGroup() ? tripDays(t) : fmtDate(t.date)) || MONTHS[i]}`
    : prop ? `Predlog skupine · ${MONTHS[i]}` : `Predlog · ${MONTHS[i]}`;
  const foot = t.expenses.length ? `<b>${eur0(perPerson(t))}</b> na osebo` : d ? `<b>~${destCost(d)} €</b> na osebo` : '';
  const im = d ? imgAttrs(d, 'strong') : { cls: 'no-img', attrs: 'style="background:linear-gradient(135deg, var(--indigo), var(--blue))"' };
  const act = t.dest || prop || !d ? `data-open="${i}"` : `data-suggest="${d.id}" data-month="${i}"`;
  return `<button class="feature ${im.cls}" ${act} ${im.attrs}>
      ${d ? `<span class="feature-emoji">${d.emoji}</span>` : ''}
      <span class="feature-eyebrow">${esc(eyebrow)}</span>
      <span class="feature-title">${esc(name)}</span>
      ${foot ? `<span class="feature-foot">${foot}</span>` : ''}
    </button>`;
}

function ringHTML(done) {
  const C = 2 * Math.PI * 50;
  return `<span class="ring"><svg viewBox="0 0 120 120">
      <defs><linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#FF2D55"/><stop offset="1" stop-color="#FF9500"/></linearGradient></defs>
      <circle class="track" cx="60" cy="60" r="50"/>
      ${done ? `<circle class="prog" cx="60" cy="60" r="50" stroke-dasharray="${C}" stroke-dashoffset="${C * (1 - done / 12)}"/>` : ''}
    </svg></span>`;
}

function viewHome() {
  const done = state.trips.filter(t => t.done).length;
  const left = limit() * 12 - spentAll();
  const stories = state.trips.reduce((a, t) => a + (inGroup() ? (t.stories || []).length : (t.story || '').trim() ? 1 : 0), 0);
  const ico = (c, path) => `<span class="tile-ico" style="background:${color(c)}"><svg viewBox="0 0 24 24">${path}</svg></span>`;
  return `
    <div class="title-row"><h1 class="large-title">Leto ${YEAR}</h1>${profileBtnHTML()}</div>
    ${inGroup() && cloud.groups.length > 1 ? `<button class="home-group" data-go="groups">${esc(cloud.data.group.name)}${CHEV}</button>` : ''}
    ${heroHTML()}
    <div class="tiles">
      <button class="tile" data-go="year">${ringHTML(done)}
        <span class="tile-text"><b>${done} od 12</b><small>Moji vikendi</small></span></button>
      <button class="tile" data-go="budget">${ico('--green', '<path d="M3 7h15a3 3 0 013 3v7a3 3 0 01-3 3H6a3 3 0 01-3-3zM3 7a3 3 0 013-3h10M16.5 13.5h.01"/>')}
        <span class="tile-text"><b class="${left < 0 ? 'neg' : ''}">${eur0(left)}</b><small>Še na voljo</small></span></button>
      <button class="tile" data-go="stories">${ico('--orange', '<path d="M12 6c-2-1.6-5-2-9-2v14c4 0 7 .4 9 2 2-1.6 5-2 9-2V4c-4 0-7 .4-9 2zM12 6v14"/>')}
        <span class="tile-text"><b>${stories}</b><small>${stories === 1 ? 'Zgodba' : stories === 2 ? 'Zgodbi' : stories === 3 || stories === 4 ? 'Zgodbe' : 'Zgodb'}</small></span></button>
      <button class="tile" data-expense>${ico('--blue', '<path d="M12 5v14M5 12h14"/>')}
        <span class="tile-text"><b>Strošek</b><small>Dodaj nov</small></span></button>
    </div>`;
}

/* ---------- Pogled: Moji vikendi (12 kvadratkov) ---------- */
function viewYear() {
  const tiles = state.trips.map((t, i) => {
    const d = t.dest && destById(t.destId);
    const im = d ? imgAttrs(d, 'strong') : { cls: '', attrs: '' };
    const prop = !t.dest && topProposal(t), more = prop ? t.proposals.length - 1 : 0;
    return `<button class="month ${t.dest ? 'set' : prop ? 'prop-only' : ''} ${im.cls}" data-open="${i}" ${im.attrs}>
      <span class="month-name">${MONTHS[i].slice(0, 3)}</span>
      ${t.done ? CHECK : prop ? voteRing(activeVotes(prop).length) : inGroup() && t.dest ? voteRing(members().length, true) : ''}
      ${prop ? `<span class="month-prop"><span class="month-dest">${esc(prop.dest_name)}</span><small>Predlog${more ? ` · +${more}` : ''}</small></span>`
        : `<span class="month-dest">${t.dest ? esc(t.dest) : '+'}</span>`}
    </button>`;
  }).join('');
  return `${backBtn}<h1 class="large-title">Moji vikendi</h1>
    <div class="months">${tiles}</div>`;
}

/* ---------- Pogled: Proračun ---------- */
function expenseListHTML() {
  const rows = state.trips.flatMap((t, i) => t.expenses.map(e => ({ e, i }))).reverse().map(({ e, i }) => {
    const c = cat(e.cat);
    return `<button class="row" data-open="${i}"><span class="icon-sq emoji" style="background:${color(c.color)}">${c.emoji}</span>
      <span class="row-main">${expText(e, MONTHS[i])}</span><span class="row-trail">${eur(+e.amount)}</span></button>`;
  }).join('');
  return rows ? `<div class="section-header">Stroški</div><div class="list with-icons">${rows}</div>` : '';
}
function viewBudget() {
  const trips = state.trips, L = limit(), year = L * 12;
  const spent = spentAll(), left = year - spent;
  const max = Math.max(L * 1.25, ...trips.map(perPerson));
  const bars = trips.map((t, i) => {
    const pp = perPerson(t), h = pp ? Math.max(2, pp / max * 100) : 2;
    return `<button class="bar-col" data-open="${i}" aria-label="${MONTHS[i]}: ${eur0(pp)}"><span class="bar ${!pp ? 'none' : pp > L ? 'over' : ''}" style="height:${h}%"></span></button>`;
  }).join('');
  const cats = CATS.map(c => ({ ...c, sum: trips.reduce((a, t) => a + t.expenses.filter(e => e.cat === c.id).reduce((s, e) => s + (+e.amount || 0), 0) / Math.max(1, t.people), 0) }))
    .filter(c => c.sum > 0).sort((a, b) => b.sum - a.sum);
  return `${backBtn}<h1 class="large-title">Proračun</h1>
    <div class="card money">
      <small>${left < 0 ? 'Čez proračun' : 'Še na voljo'} · na osebo</small>
      <b class="money-big ${left < 0 ? 'neg' : ''}">${eur0(Math.abs(left))}</b>
      <div class="meter"><i class="${spent > year ? 'over' : spent > year * .85 ? 'warn' : ''}" style="width:${Math.min(100, spent / year * 100)}%"></i></div>
      <div class="money-row"><span>Porabljeno ${eur0(spent)}</span><span>od ${eur0(year)}</span></div>
    </div>
    <div class="actions">
      <button class="big-btn" data-expense>Dodaj strošek</button>
      <button class="big-btn secondary" id="editLimit">Spremeni proračun</button>
    </div>
    <div class="section-header">Po mesecih</div>
    <div class="card chart">
      <div class="bars"><div class="limit" style="bottom:${L / max * 100}%"><span>${L} €</span></div>${bars}</div>
      <div class="bar-labels">${MONTHS.map(m => `<span>${m[0]}</span>`).join('')}</div>
    </div>
    ${expenseListHTML()}
    ${inGroup() ? settlementHTML() : ''}
    ${cats.length ? `<div class="section-header">Po kategorijah</div><div class="list with-icons">${cats.map(c => `<div class="row">
      <span class="icon-sq emoji" style="background:${color(c.color)}">${c.emoji}</span>
      <span class="row-main">${c.name}</span><span class="row-trail">${eur(c.sum)}</span></div>`).join('')}</div>` : ''}`;
}

function showSheet() {
  const sh = $('#sheet');
  sh.querySelector('.sheet-body').scrollTop = 0;
  $('#backdrop').classList.add('open');
  sh.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function openLimitSheet() {
  let v = limit();
  $('#sheet').innerHTML = `<div class="grabber"></div>
    <div class="sheet-nav"><button class="btn-l" id="cancel">Prekliči</button><h2>Proračun</h2><button class="btn-r" id="limSave">Shrani</button></div>
    <div class="sheet-body">
      <div class="amount"><input id="limVal" type="number" inputmode="numeric" min="10" max="5000" aria-label="Proračun na vikend" value="${v}"><span>€</span></div>
      <p class="amount-note">na osebo za en vikend</p>
      <div class="chips center">${[150, 200, 250, 300, 400].map(x => `<button class="chip" data-lim="${x}">${x} €</button>`).join('')}</div>
      <p class="amount-note" id="limYear"></p>
      ${inGroup() ? '<p class="amount-note">Velja za vso skupino.</p>' : ''}
    </div>`;
  const draw = () => {
    v = Math.round(+$('#limVal').value);
    $('#limYear').textContent = v >= 10 && v <= 5000 ? `${eur0(v * 12)} na leto` : 'Vpiši znesek med 10 in 5000 €.';
    document.querySelectorAll('[data-lim]').forEach(b => b.classList.toggle('active', +b.dataset.lim === v));
  };
  draw();
  $('#limVal').oninput = draw;
  document.querySelectorAll('[data-lim]').forEach(b => b.onclick = () => { $('#limVal').value = b.dataset.lim; draw(); });
  $('#cancel').onclick = closeSheet;
  $('#limSave').onclick = async () => {
    if (!(v >= 10 && v <= 5000)) return $('#limVal').focus();
    const btn = $('#limSave'); btn.disabled = true;
    try {
      if (inGroup()) { await rpc('group_set_limit', { p_token: cloud.token, p_limit: v }); await refreshGroup(); }
      else { await rpc('profile_set_limit', { p_profile: profile.code, p_limit: v }); state.limit = v; save(); }
      disc.budget = null;
      closeSheet(); render(); toast('Proračun shranjen');
    } catch (e) { toast(errText(e)); btn.disabled = false; }
  };
  showSheet();
}

function openExpenseSheet() {
  let c = CATS[0].id;
  const m0 = nextIdx();
  $('#sheet').innerHTML = `<div class="grabber"></div>
    <div class="sheet-nav"><button class="btn-l" id="cancel">Prekliči</button><h2>Nov strošek</h2><button class="btn-r" id="expSave">Dodaj</button></div>
    <div class="sheet-body">
      <div class="amount"><input id="expAmt" type="number" inputmode="decimal" min="0" step="0.01" placeholder="0" aria-label="Znesek"><span>€</span></div>
      <p class="amount-note" id="expNote"></p>
      <div class="chips wrap">${CATS.map(x => `<button class="chip ${x.id === c ? 'active' : ''}" data-cat="${x.id}">${x.emoji} ${x.name}</button>`).join('')}</div>
      <div class="list">
        <div class="row field"><label for="expWhat">Kaj</label><input id="expWhat" maxlength="80" autocomplete="off" enterkeyhint="done" placeholder="${CATS[0].hint}"></div>
        <div class="row field"><label>Vikend</label><select id="expMonth">${MONTHS.map((n, i) => `<option value="${i}" ${i === m0 ? 'selected' : ''}>${n}${state.trips[i].dest ? ' · ' + esc(state.trips[i].dest) : ''}</option>`).join('')}</select></div>
        ${inGroup() ? `<div class="row field"><label>Plačal</label><select id="expPayer">${members().map(m => `<option value="${m.id}" ${m.id === myId() ? 'selected' : ''}>${esc(m.name)}</option>`).join('')}</select></div>` : ''}
      </div>
    </div>`;
  const note = () => { const n = state.trips[+$('#expMonth').value].people; $('#expNote').textContent = n > 1 ? `skupni znesek, deli se na ${n}` : ''; };
  note();
  $('#expMonth').onchange = note;
  document.querySelectorAll('[data-cat]').forEach(b => b.onclick = () => {
    c = b.dataset.cat; document.querySelectorAll('[data-cat]').forEach(x => x.classList.toggle('active', x === b));
    $('#expWhat').placeholder = cat(c).hint;
  });
  $('#cancel').onclick = closeSheet;
  $('#expSave').onclick = async () => {
    const amount = Math.round(parseFloat($('#expAmt').value) * 100) / 100, m = +$('#expMonth').value;
    if (!(amount > 0 && amount < 100000)) return $('#expAmt').focus();
    const btn = $('#expSave'), what = $('#expWhat').value.trim(); btn.disabled = true;
    try {
      if (inGroup()) {
        await rpc('add_expense', { p_token: cloud.token, p_month: m, p_cat: c, p_amount: amount, p_note: what, p_paid_by: $('#expPayer').value });
        await refreshGroup();
      } else { state.trips[m].expenses.push({ cat: c, amount, note: what }); savePlan(); }
      closeSheet(); render(); toast('Strošek dodan');
    } catch (e) { toast(errText(e)); btn.disabled = false; }
  };
  showSheet();
  $('#expAmt').focus({ preventScroll: true });
}

document.addEventListener('click', e => {
  const t = s => e.target.closest(s);
  if (t('[data-go]')) go(t('[data-go]').dataset.go);
  else if (t('[data-back]')) history.back();
  else if (t('[data-expense]')) openExpenseSheet();
  else if (t('#editLimit')) openLimitSheet();
  else if (t('[data-suggest]')) openDest(t('[data-suggest]').dataset.suggest, +t('[data-suggest]').dataset.month);
});

/* ---------- Pogled: Zgodbe ---------- */
function viewStories() {
  const items = state.trips.flatMap((t, i) => inGroup()
    ? (t.stories || []).map(s => ({ t, i, text: s.text, author: memberById(s.memberId) }))
    : (t.story || '').trim() ? [{ t, i, text: t.story, author: null }] : []);
  if (!items.length) return `
    ${backBtn}<h1 class="large-title">Zgodbe</h1>
    <div class="empty">
      <div class="big">📖</div>
      <h3>Še ni zgodb</h3>
      <p>Po vsakem vikendu zapiši, kaj se je zgodilo.<br>Čez leto boš imel kaj pripovedovati.</p>
    </div>`;

  const cards = items.reverse().map(({ t, i, text, author }) => {
    const words = text.trim().split(/\s+/).length;
    return `<article class="card story" data-open="${i}">
      <div class="story-head">
        ${author ? avatar(author, 'md') : `<span class="icon-sq" style="background:${color(MONTH_COLORS[i])}">${MONTHS[i].slice(0, 3)}</span>`}
        <div><h3>${esc(t.dest || MONTHS[i])}</h3>
        <div class="story-meta">${author ? esc(memberName(author.id)) + ' · ' : ''}${MONTHS[i]} ${YEAR}${t.date ? ' · ' + esc(fmtDate(t.date)) : ''}${!author && t.people > 1 ? ' · ' + t.people + ' osebe' : ''}</div></div>
      </div>
      <p>${esc(text)}</p>
      <div class="story-foot">${words} besed · ${Math.max(1, Math.round(words / 200))} min branja</div>
    </article>`;
  }).join('');

  return `
    ${backBtn}<h1 class="large-title">Zgodbe</h1>
    <p class="subtitle">${items.length} ${items.length === 1 ? 'zgodba' : items.length === 2 ? 'zgodbi' : items.length < 5 ? 'zgodbe' : 'zgodb'} letos</p>
    ${cards}`;
}

/* ---------- Sheet: urejanje vikenda ---------- */
let draft = null, draftIdx = -1;

document.addEventListener('click', e => {
  const o = e.target.closest('[data-open]');
  if (o && !e.target.closest('.sheet')) openSheet(+o.dataset.open);
});

function openSheet(i) {
  draftIdx = i;
  draft = JSON.parse(JSON.stringify(state.trips[i]));
  const orig = JSON.parse(JSON.stringify(state.trips[i]));
  const group = inGroup();
  const others = group ? (draft.stories || []).filter(s => s.memberId !== myId()).map(s => `
    <div class="card story small"><div class="story-head">${avatar(memberById(s.memberId), 'md')}<h3>${esc(memberName(s.memberId))}</h3></div>
    <p>${esc(s.text)}</p></div>`).join('') : '';
  const sh = $('#sheet');
  sh.innerHTML = `
    <div class="grabber"></div>
    <div class="sheet-nav">
      <button class="btn-l" id="cancel">Prekliči</button>
      <h2>${MONTHS[i]}</h2>
      <button class="btn-r" id="saveBtn">Shrani</button>
    </div>
    <div class="sheet-body">
      <div class="section-header" style="margin-top:8px">Vikend</div>
      <div class="list">
        ${group ? `<div class="row field"><label>Destinacija</label><span class="fchosen" id="fChosen">${esc(draft.dest) || 'Še ni izbrana'}</span></div>`
          : `<div class="row field"><label>Destinacija</label><input id="fDest" placeholder="npr. Trst" value="${esc(draft.dest)}"></div>`}
        ${group ? `<div class="row field"><label>Datum</label><span class="fchosen" id="fDay">${tripDays(draft) || 'Še ni izbran'}</span></div>` : `<div class="row field"><label>Datum</label><input id="fDate" type="date" min="${YEAR}-${String(i + 1).padStart(2, '0')}-01" max="${YEAR}-${String(i + 1).padStart(2, '0')}-31" value="${esc(draft.date)}"></div>`}
        ${group ? `<div class="row field"><label>Oseb</label><span style="flex:1;text-align:right;color:var(--label2)">${draft.people} (vsi člani)</span></div>`
          : `<div class="row field"><label>Oseb</label><span style="flex:1;text-align:right;color:var(--label2)" id="pplVal">${draft.people}</span>
          <span class="stepper"><button id="pplMinus">−</button><button id="pplPlus">+</button></span></div>`}
      </div>

      ${group ? `<div id="propBox">${proposalsHTML(i)}</div>
      <div id="dayBox">${weekendsHTML(i)}</div>` : ''}

      <div id="resBox">${tripReservation(draft, i)}</div>
      ${draft.dest || group ? '' : `<p class="section-footer">Ne veš, kam? <button class="link" id="goDiscover">Odkrij destinacije</button></p>`}

      <div class="section-header">Stroški</div>
      <div class="list" id="budgetBox"></div>
      <p class="section-footer">${group ? 'Vpiši, kdo je kaj plačal. Poravnavo vidiš v zavihku Proračun.' : 'Vpiši skupne stroške skupine — aplikacija jih razdeli na osebo.'}</p>

      <div class="section-header">${group ? 'Tvoja zgodba' : 'Zgodba'}</div>
      <div class="list"><textarea class="story-input" id="fStory" placeholder="Kaj se je zgodilo? Kaj boš o tem vikendu pripovedoval čez 10 let?">${esc(draft.story)}</textarea></div>
      ${others ? `<div class="section-header">Zgodbe ostalih</div>${others}` : ''}

      <div class="section-header"></div>
      <div class="list">
        <div class="row"><span class="row-main">Vikend opravljen</span><input type="checkbox" class="ios-toggle" id="fDone" ${draft.done ? 'checked' : ''}></div>
      </div>

      ${group ? '' : `<div class="section-header"></div>
      <div class="list"><button class="row danger" id="resetBtn">Počisti mesec</button></div>`}
    </div>`;

  renderBudgetBox();
  if (group) { bindProposals(); bindWeekends(); hydrateImages(sh); }

  const refreshRes = () => { $('#resBox').innerHTML = tripReservation(draft, draftIdx); };
  if (!group) $('#fDest').oninput = e => {
    draft.dest = e.target.value;
    const d = draft.destId && destById(draft.destId);
    if (d && d.name !== draft.dest) { draft.destId = ''; refreshRes(); }
  };
  if (!group) $('#fDate').oninput = e => { draft.date = e.target.value; refreshRes(); };
  if ($('#goDiscover')) $('#goDiscover').onclick = () => {
    const m = draftIdx; closeSheet(); disc.month = m; go('discover');
  };
  $('#fStory').oninput = e => draft.story = e.target.value;
  $('#fDone').onchange = e => draft.done = e.target.checked;
  if (!group) {
    $('#pplMinus').onclick = () => { draft.people = Math.max(1, draft.people - 1); $('#pplVal').textContent = draft.people; renderBudgetBox(); refreshRes(); };
    $('#pplPlus').onclick = () => { draft.people = Math.min(30, draft.people + 1); $('#pplVal').textContent = draft.people; renderBudgetBox(); refreshRes(); };
    $('#resetBtn').onclick = () => {
      if (confirm(`Počistim vse podatke za ${MONTHS[draftIdx]}?`)) { state.trips[draftIdx] = blankTrip(); savePlan(); closeSheet(); render(); }
    };
  }
  $('#cancel').onclick = closeSheet;
  $('#saveBtn').onclick = async () => {
    if (!group) { state.trips[draftIdx] = draft; savePlan(); closeSheet(); render(); return; }
    const btn = $('#saveBtn'); btn.disabled = true; btn.textContent = 'Shranjujem …';
    try {
      await saveGroupTrip(draftIdx, orig, draft);
      await refreshGroup();
      closeSheet(); render(); toast('Shranjeno za vso skupino');
    } catch (e) { toast(errText(e)); btn.disabled = false; btn.textContent = 'Shrani'; }
  };

  sh.querySelector('.sheet-body').scrollTop = 0;
  $('#backdrop').classList.add('open');
  sh.classList.add('open');
  document.body.style.overflow = 'hidden';
}

/* Naslov je, kaj je bilo plačano (če je vpisano), pod njim kategorija in plačnik */
function expText(e, ...extra) {
  const name = cat(e.cat).name;
  const sub = [e.note ? name : '', inGroup() ? 'Plačal: ' + memberName(e.paidBy) : '', ...extra].filter(Boolean).join(' · ');
  return `<div class="row-title exp-title">${esc(e.note || name)}</div>${sub ? `<div class="row-sub">${esc(sub)}</div>` : ''}`;
}

function renderBudgetBox() {
  const pp = perPerson(draft);
  const pct = pp / limit() * 100;
  const rows = draft.expenses.map((e, k) => {
    const c = cat(e.cat);
    return `<div class="row" style="--inset:60px">
      <span class="icon-sq emoji" style="background:${color(c.color)}">${c.emoji}</span>
      <span class="row-main">${expText(e)}</span>
      <span class="row-trail">${eur(+e.amount)}</span>
      <button class="del-btn" data-del="${k}" aria-label="Odstrani">−</button>
    </div>`;
  }).join('');

  $('#budgetBox').innerHTML = `
    <div class="budget-box">
      <div class="budget-top"><b>${eur(pp)}</b><span>od ${limit()} € na osebo</span></div>
      <div class="meter"><i class="${pct > 100 ? 'over' : pct > 85 ? 'warn' : ''}" style="width:${Math.min(100, pct)}%"></i></div>
      ${draft.people > 1 ? `<div class="section-footer" style="margin:8px 0 0">Skupaj ${eur(total(draft))} · ${draft.people} osebe</div>` : ''}
    </div>
    ${rows}
    ${inGroup() ? `<div class="add-row"><span class="add-label">Plačal</span>
      <select id="newPayer">${members().map(m => `<option value="${m.id}" ${m.id === (lastPayer || myId()) ? 'selected' : ''}>${esc(m.id === myId() ? m.name + ' (ti)' : m.name)}</option>`).join('')}</select></div>` : ''}
    <div class="add-row">
      <select id="newCat">${CATS.map(c => `<option value="${c.id}">${c.emoji} ${c.name}</option>`).join('')}</select>
      <input id="newAmt" type="number" inputmode="decimal" min="0" step="0.01" placeholder="0 €">
      <button class="add-btn" id="addExp" aria-label="Dodaj">+</button>
    </div>
    <div class="add-row what"><input id="newWhat" maxlength="80" autocomplete="off" enterkeyhint="done" aria-label="Kaj" placeholder="Kaj, ${CATS[0].hint}"></div>`;

  $('#addExp').onclick = addExpense;
  $('#newAmt').onkeydown = $('#newWhat').onkeydown = e => { if (e.key === 'Enter') addExpense(); };
  $('#newCat').onchange = () => { $('#newWhat').placeholder = 'Kaj, ' + cat($('#newCat').value).hint; };
  $('#budgetBox').querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
    draft.expenses.splice(+b.dataset.del, 1); renderBudgetBox();
  });
}

function addExpense() {
  const amt = parseFloat(String($('#newAmt').value).replace(',', '.'));
  if (!(amt > 0)) { $('#newAmt').focus(); return; }
  const e = { cat: $('#newCat').value, amount: amt, note: $('#newWhat').value.trim() };
  if ($('#newPayer')) e.paidBy = lastPayer = $('#newPayer').value;
  draft.expenses.push(e);
  const keepCat = $('#newCat').value;
  renderBudgetBox();
  $('#newCat').value = keepCat;
  $('#newCat').onchange();
}
let lastPayer = null;

function closeSheet() {
  $('#sheet').classList.remove('open');
  $('#backdrop').classList.remove('open');
  document.body.style.overflow = '';
  draft = null;
}
$('#backdrop').addEventListener('click', closeSheet);
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#sheet').classList.contains('open')) closeSheet(); });

/* ---------- Zagon ---------- */
startApp();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(() => {});
}

// iOS upošteva "user-scalable=no" le deloma, zato povečavo s prsti ustavimo tudi tukaj
['gesturestart', 'gesturechange'].forEach(ev => document.addEventListener(ev, e => e.preventDefault()));
