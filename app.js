/* ===== Rebirth · osnovna logika ===== */
const YEAR = 2027;
const LIMIT = 250; // € na osebo na vikend
const STORE_KEY = 'rebirth-v1';

const MONTHS = ['Januar', 'Februar', 'Marec', 'April', 'Maj', 'Junij', 'Julij', 'Avgust', 'September', 'Oktober', 'November', 'December'];
const MONTH_COLORS = ['--blue', '--indigo', '--teal', '--green', '--green', '--orange', '--red', '--pink', '--orange', '--purple', '--indigo', '--blue'];
const CATS = [
  { id: 'travel', name: 'Prevoz', emoji: '🚆', color: '--blue' },
  { id: 'sleep', name: 'Prenočišče', emoji: '🛏️', color: '--indigo' },
  { id: 'food', name: 'Hrana', emoji: '🍝', color: '--orange' },
  { id: 'fun', name: 'Aktivnosti', emoji: '🎟️', color: '--pink' },
  { id: 'other', name: 'Drugo', emoji: '✨', color: '--teal' },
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

/* ---------- Tabi ---------- */
const TITLES = { year: 'Leto ' + YEAR, discover: 'Odkrij', chat: 'Klepet', budget: 'Proračun', stories: 'Zgodbe' };
let tab = 'year';

function render() {
  const v = $('#view');
  v.style.animation = 'none'; v.offsetHeight; v.style.animation = '';
  v.innerHTML = ({ year: viewYear, discover: viewDiscover, chat: viewChat, budget: viewBudget, stories: viewStories })[tab]();
  $('#navTitle').textContent = tab === 'chat' && inGroup() ? cloud.data.group.name : TITLES[tab];
  document.querySelectorAll('.tabbar button').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  document.body.classList.toggle('chat-mode', tab === 'chat' && inGroup());
  hydrateImages(v);
  if (tab === 'chat') afterChatRender();
  updateChatBadge();
}

document.querySelectorAll('.tabbar button').forEach(b => b.addEventListener('click', () => {
  if (tab === b.dataset.tab) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
  tab = b.dataset.tab; window.scrollTo(0, 0); render();
}));

window.addEventListener('scroll', () => $('#navbar').classList.toggle('scrolled', window.scrollY > 36), { passive: true });

/* ---------- Pogled: Leto ---------- */
function viewYear() {
  const done = state.trips.filter(t => t.done).length;
  const spent = state.trips.filter(t => t.done).reduce((a, t) => a + perPerson(t), 0);
  const avg = done ? spent / done : 0;
  const C = 2 * Math.PI * 50;
  const offset = C * (1 - done / 12);
  const next = state.trips.findIndex(t => !t.done);

  const rows = state.trips.map((t, i) => {
    let trail;
    if (t.done) trail = CHECK;
    else if (t.dest) trail = `<span>${esc(fmtDate(t.date) || 'Načrtovano')}</span>${CHEV}`;
    else trail = `<span class="pill ${i === next ? 'blue' : ''}">Načrtuj</span>`;
    const props = (t.proposals || []).length;
    const sub = t.dest ? esc(t.dest) + (t.expenses.length ? ' · ' + eur0(perPerson(t)) + '/os.' : '')
      : props ? `👍 ${props} ${props === 1 ? 'predlog' : props === 2 ? 'predloga' : props < 5 ? 'predlogi' : 'predlogov'} · vodi ${esc(t.proposals[0].dest_name)}`
      : 'Še ni destinacije';
    return `<button class="row" data-open="${i}">
      <span class="icon-sq" style="background:${color(MONTH_COLORS[i])}">${MONTHS[i].slice(0, 3)}</span>
      <span class="row-main"><div class="row-title">${MONTHS[i]}</div><div class="row-sub">${sub}</div></span>
      <span class="row-trail">${trail}</span>
    </button>`;
  }).join('');

  return `
    <div class="title-row"><h1 class="large-title">Leto ${YEAR}</h1>${profileBtnHTML()}</div>
    <p class="subtitle">En vikend na mesec. Nova destinacija. Nova zgodba.</p>

    <div class="card hero">
      <div class="ring">
        <svg viewBox="0 0 120 120">
          <defs><linearGradient id="ringGrad" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stop-color="#FF2D55"/><stop offset="1" stop-color="#FF9500"/></linearGradient></defs>
          <circle class="track" cx="60" cy="60" r="50"/>
          <circle class="prog" cx="60" cy="60" r="50" stroke-dasharray="${C}" stroke-dashoffset="${offset}"/>
        </svg>
        <div class="ring-label"><b>${done}</b><small>od 12</small></div>
      </div>
      <div class="hero-text">
        <h3>${done === 0 ? 'Začni svojo prvo zgodbo' : done === 12 ? 'Leto popolnih zgodb 🎉' : `Še ${12 - done} vikendov`}</h3>
        <p>${done === 0 ? 'Izberi mesec in načrtuj prvi vikend.' : 'Vsak vikend je nova zgodba.'}</p>
        <div class="hero-stats">
          <div><b>${eur0(spent)}</b>porabljeno</div>
          <div><b>${eur0(avg)}</b>na vikend</div>
        </div>
      </div>
    </div>

    ${groupRowHTML()}

    <div class="section-header">Vikendi</div>
    <div class="list with-icons">${rows}</div>
    <p class="section-footer">Proračun: do ${LIMIT} € na osebo za 1–3 dni.</p>`;
}

/* ---------- Pogled: Proračun ---------- */
function viewBudget() {
  const trips = state.trips;
  const spent = trips.reduce((a, t) => a + perPerson(t), 0);
  const withCost = trips.filter(t => t.expenses.length);
  const avg = withCost.length ? spent / withCost.length : 0;
  const yearBudget = LIMIT * 12;
  const max = Math.max(LIMIT * 1.25, ...trips.map(perPerson));

  const bars = trips.map(t => {
    const pp = perPerson(t);
    const h = pp ? Math.max(2, pp / max * 100) : 2;
    return `<div class="bar-col"><div class="bar ${!pp ? 'none' : pp > LIMIT ? 'over' : ''}" style="height:${h}%"></div></div>`;
  }).join('');
  const labels = MONTHS.map(m => `<span>${m[0]}</span>`).join('');

  const byCat = CATS.map(c => ({
    ...c,
    sum: trips.reduce((a, t) => a + t.expenses.filter(e => e.cat === c.id).reduce((s, e) => s + (+e.amount || 0), 0) / Math.max(1, t.people), 0),
  }));
  const catRows = byCat.map(c => `<div class="row">
      <span class="icon-sq emoji" style="background:${color(c.color)}">${c.emoji}</span>
      <span class="row-main"><div class="row-title">${c.name}</div></span>
      <span class="row-trail">${eur(c.sum)}</span></div>`).join('');

  const left = yearBudget - spent;
  return `
    <h1 class="large-title">Proračun</h1>
    <p class="subtitle">Vsi zneski so na osebo.</p>

    <div class="stats">
      <div class="stat"><small>Porabljeno</small><b>${eur0(spent)}</b></div>
      <div class="stat"><small>Povprečje / vikend</small><b>${eur0(avg)}</b></div>
      <div class="stat wide">
        <small>Letni okvir ${eur0(yearBudget)}</small>
        <b style="color:${left < 0 ? 'var(--red)' : 'var(--green)'}">${left < 0 ? 'Čez za ' + eur0(-left) : 'Ostane ' + eur0(left)}</b>
        <div class="meter" style="margin-top:10px"><i class="${spent > yearBudget ? 'over' : spent > yearBudget * .85 ? 'warn' : ''}" style="width:${Math.min(100, spent / yearBudget * 100)}%"></i></div>
      </div>
    </div>

    <div class="section-header">Po mesecih</div>
    <div class="card chart">
      <div class="bars">
        <div class="limit" style="bottom:${LIMIT / max * 100}%"><span>${LIMIT} €</span></div>
        ${bars}
      </div>
      <div class="bar-labels">${labels}</div>
    </div>

    ${inGroup() ? settlementHTML() : ''}

    <div class="section-header">Po kategorijah</div>
    <div class="list with-icons">${catRows}</div>`;
}

/* ---------- Pogled: Zgodbe ---------- */
function viewStories() {
  const items = state.trips.flatMap((t, i) => inGroup()
    ? (t.stories || []).map(s => ({ t, i, text: s.text, author: memberById(s.memberId) }))
    : (t.story || '').trim() ? [{ t, i, text: t.story, author: null }] : []);
  if (!items.length) return `
    <h1 class="large-title">Zgodbe</h1>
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
    <h1 class="large-title">Zgodbe</h1>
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
        <div class="row field"><label>Destinacija</label><input id="fDest" placeholder="npr. Trst" value="${esc(draft.dest)}"></div>
        <div class="row field"><label>Datum</label><input id="fDate" type="date" min="${YEAR}-${String(i + 1).padStart(2, '0')}-01" max="${YEAR}-${String(i + 1).padStart(2, '0')}-31" value="${esc(draft.date)}"></div>
        ${group ? `<div class="row field"><label>Oseb</label><span style="flex:1;text-align:right;color:var(--label2)">${draft.people} (vsi člani)</span></div>`
          : `<div class="row field"><label>Oseb</label><span style="flex:1;text-align:right;color:var(--label2)" id="pplVal">${draft.people}</span>
          <span class="stepper"><button id="pplMinus">−</button><button id="pplPlus">+</button></span></div>`}
      </div>

      ${group ? `<div id="propBox">${proposalsHTML(i)}</div>` : ''}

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
  if (group) { bindProposals(); hydrateImages(sh); }

  const refreshRes = () => { $('#resBox').innerHTML = tripReservation(draft, draftIdx); };
  $('#fDest').oninput = e => {
    draft.dest = e.target.value;
    const d = draft.destId && destById(draft.destId);
    if (d && d.name !== draft.dest) { draft.destId = ''; refreshRes(); }
  };
  $('#fDate').oninput = e => { draft.date = e.target.value; refreshRes(); };
  if ($('#goDiscover')) $('#goDiscover').onclick = () => {
    const m = draftIdx; closeSheet(); disc.month = m; tab = 'discover'; window.scrollTo(0, 0); render();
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

function renderBudgetBox() {
  const pp = perPerson(draft);
  const pct = pp / LIMIT * 100;
  const rows = draft.expenses.map((e, k) => {
    const c = cat(e.cat);
    return `<div class="row" style="--inset:60px">
      <span class="icon-sq emoji" style="background:${color(c.color)}">${c.emoji}</span>
      <span class="row-main"><div class="row-title">${c.name}</div>${inGroup()
        ? `<div class="row-sub">Plačal: ${esc(memberName(e.paidBy))}${e.note ? ' · ' + esc(e.note) : ''}</div>`
        : e.note ? `<div class="row-sub">${esc(e.note)}</div>` : ''}</span>
      <span class="row-trail">${eur(+e.amount)}</span>
      <button class="del-btn" data-del="${k}" aria-label="Odstrani">−</button>
    </div>`;
  }).join('');

  $('#budgetBox').innerHTML = `
    <div class="budget-box">
      <div class="budget-top"><b>${eur(pp)}</b><span>od ${LIMIT} € na osebo</span></div>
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
    </div>`;

  $('#addExp').onclick = addExpense;
  $('#newAmt').onkeydown = e => { if (e.key === 'Enter') addExpense(); };
  $('#budgetBox').querySelectorAll('[data-del]').forEach(b => b.onclick = () => {
    draft.expenses.splice(+b.dataset.del, 1); renderBudgetBox();
  });
}

function addExpense() {
  const amt = parseFloat(String($('#newAmt').value).replace(',', '.'));
  if (!(amt > 0)) { $('#newAmt').focus(); return; }
  const e = { cat: $('#newCat').value, amount: amt, note: '' };
  if ($('#newPayer')) e.paidBy = lastPayer = $('#newPayer').value;
  draft.expenses.push(e);
  const keepCat = $('#newCat').value;
  renderBudgetBox();
  $('#newCat').value = keepCat;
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
