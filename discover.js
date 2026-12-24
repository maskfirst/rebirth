/* ===== Rebirth · Odkrij (priporočila destinacij) ===== */
const disc = { month: null, budget: null /* = proračun */, type: 'all', maxHours: 0, country: 'all', showOff: false };

const destById = id => DESTINATIONS.find(d => d.id === id);
const inSeason = (d, m) => !d.months || d.months.includes(m + 1);
const pad = n => String(n).padStart(2, '0');
const iso = dt => `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}`;
const gradient = d => { const [a, b] = TYPE_GRADIENTS[d.types[0]] || TYPE_GRADIENTS.mesto; return `linear-gradient(135deg, ${a}, ${b})`; };
const typeNames = d => d.types.map(t => (TYPES.find(x => x.id === t) || {}).name).join(' · ');

function fmtHours(h) {
  const m = Math.max(10, Math.round(h * 6) * 10), hh = Math.floor(m / 60), mm = m % 60; // zaokroženo na 10 min
  return hh ? `${hh} h${mm ? ' ' + mm + ' min' : ''}` : `${mm} min`;
}

/* ---------- Lokacija in pot ---------- */
const origin = () => state.origin || ORIGINS[0];

function km(lat1, lng1, lat2, lng2) {
  const r = Math.PI / 180, a = Math.sin((lat2 - lat1) * r / 2) ** 2 +
    Math.cos(lat1 * r) * Math.cos(lat2 * r) * Math.sin((lng2 - lng1) * r / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(a));
}

/* Čas in strošek prevoza v bazi veljata za Ljubljano; za drugo izhodišče
   ju sorazmerno prilagodimo glede na razdaljo. */
function route(d) {
  const o = origin(), lj = ORIGINS[0];
  const dist = km(o.lat, o.lng, d.lat, d.lng);
  const ratio = dist / km(lj.lat, lj.lng, d.lat, d.lng);
  // Pri kratkih razdaljah samo razmerje podceni čas (ceste, mesta), zato vzamemo
  // tudi preprosto oceno: ovinkasta pot pri ~75 km/h + 15 min.
  const simple = dist * 1.35 / 75 + 0.25;
  return {
    dist,
    local: dist < 8,
    hours: o.id === lj.id ? d.hours : Math.max(0.3, d.hours * ratio, simple),
    travel: Math.max(5, Math.round(d.cost[0] * ratio / 5) * 5),
  };
}
const costs = d => [route(d).travel, d.cost[1], d.cost[2], d.cost[3]];
const destCost = d => costs(d).reduce((a, b) => a + b, 0);

function setOrigin(value) {
  if (value === 'gps') {
    if (!navigator.geolocation) { toast('Lokacija ni na voljo'); return render(); }
    toast('Iščem tvojo lokacijo …');
    navigator.geolocation.getCurrentPosition(
      p => {
        state.origin = { id: 'gps', name: 'Moja lokacija', lat: p.coords.latitude, lng: p.coords.longitude };
        save(); render(); toast('Izhodišče: moja lokacija');
      },
      () => { toast('Lokacije ni bilo mogoče dobiti'); render(); },
      { timeout: 10000, maximumAge: 600000 });
    return;
  }
  state.origin = ORIGINS.find(o => o.id === value) || ORIGINS[0];
  save(); render();
}

/* ---------- Slike (Wikipedia / Wikimedia Commons) ---------- */
const IMG_KEY = 'rebirth-img-v2'; // ob menjavi slik v WIKI povečaj številko
try { localStorage.removeItem('rebirth-img-v1'); } catch (e) { /* prazno */ }
const imgCache = (() => { try { return JSON.parse(localStorage.getItem(IMG_KEY)) || {}; } catch (e) { return {}; } })();
const imgPending = {};

function imageFor(d) {
  if (d.id in imgCache) return Promise.resolve(imgCache[d.id]);
  if (imgPending[d.id]) return imgPending[d.id];
  return imgPending[d.id] = fetch(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(d.wiki)}`)
    .then(r => r.ok ? r.json() : null)
    .then(j => {
      const o = j && j.originalimage, t = j && j.thumbnail;
      let url = null;
      if (o && o.width > 960 && t) url = t.source.replace(/\/\d+px-/, '/960px-');
      else if (o) url = o.source;
      imgCache[d.id] = url;
      localStorage.setItem(IMG_KEY, JSON.stringify(imgCache));
      return url;
    })
    .catch(() => null) // brez povezave: ostane barvna kartica, poskusimo spet naslednjič
    .finally(() => { delete imgPending[d.id]; });
}

const SHADE = {
  strong: 'linear-gradient(to top, rgba(0,0,0,.72), rgba(0,0,0,.05) 65%)',
  soft: 'linear-gradient(to top, rgba(0,0,0,.35), rgba(0,0,0,0) 50%)',
  none: 'linear-gradient(transparent, transparent)',
};

/* Atributi za element s sliko: če je naslov slike že znan, jo prikažemo takoj
   (brskalnik jo ima v predpomnilniku), sicer "nalagam" brez emojija.
   Emoji se pokaže samo, če slike ni (no-img). */
function imgAttrs(d, shade = 'soft') {
  const known = d.id in imgCache, url = imgCache[d.id];
  const state = known ? (url ? 'has-img' : 'no-img') : 'img-loading';
  const bg = url ? `${SHADE[shade]}, url(&quot;${url}&quot;), ${gradient(d)}` : gradient(d);
  return { cls: state, attrs: `data-img="${d.id}" data-shade="${shade}" style="background:${bg}"` };
}

function hydrateImages(root = document) {
  root.querySelectorAll('[data-img].img-loading').forEach(el => {
    const d = destById(el.dataset.img);
    if (!d) return;
    imageFor(d).then(url => {
      const fail = () => { el.classList.remove('img-loading'); el.classList.add('no-img'); };
      if (!url) return fail();
      const img = new Image();
      img.onload = () => {
        el.style.background = `${SHADE[el.dataset.shade] || SHADE.soft}, url("${url}"), ${gradient(d)}`;
        el.classList.remove('img-loading');
        el.classList.add('has-img');
      };
      img.onerror = fail;
      img.src = url;
    });
  });
}

/* V ozadju vnaprej naloži vse slike, da so ob odprtju takoj tam */
function prefetchImages() {
  const go = () => DESTINATIONS.forEach((d, k) => setTimeout(() =>
    imageFor(d).then(url => { if (url) new Image().src = url; }), k * 120));
  ('requestIdleCallback' in window) ? requestIdleCallback(go, { timeout: 3000 }) : setTimeout(go, 1500);
}

/* ---------- Datumi vikenda ---------- */
function firstUnplanned() {
  const i = state.trips.findIndex(t => !t.done && !t.dest);
  return i < 0 ? 0 : i;
}

function weekendFor(m, nights, date) {
  let ci;
  if (date) ci = new Date(date + 'T12:00');
  else {
    ci = new Date(YEAR, m, 1, 12);
    while (ci.getDay() !== 6) ci.setDate(ci.getDate() + 1); // sobota
    if (nights >= 2) {
      if (ci.getDate() === 1) ci.setDate(ci.getDate() + 7);
      ci.setDate(ci.getDate() - 1); // petek
    }
  }
  const co = new Date(ci); co.setDate(co.getDate() + nights);
  return { ci: iso(ci), co: iso(co) };
}

/* ---------- Povezave za rezervacijo ---------- */
function bookingLinks(d, w, people) {
  const q = encodeURIComponent(d.query);
  const o = origin();
  const from = encodeURIComponent(o.id === 'gps' ? `${o.lat},${o.lng}` : `${o.name}, Slovenija`);
  const rooms = Math.max(1, Math.ceil(people / 2));
  const links = [
    { name: 'Booking.com', sub: 'Hoteli in apartmaji', bg: '#003580', mark: 'B',
      url: `https://www.booking.com/searchresults.html?ss=${q}&checkin=${w.ci}&checkout=${w.co}&group_adults=${people}&no_rooms=${rooms}&group_children=0` },
    { name: 'Airbnb', sub: 'Stanovanja za skupino', bg: '#FF385C', mark: 'A',
      url: `https://www.airbnb.com/s/${q}/homes?checkin=${w.ci}&checkout=${w.co}&adults=${people}` },
    { name: 'Pot z Google Maps', sub: `${o.name} → ${d.name} · ~${fmtHours(route(d).hours)}`, bg: '#34C759', mark: '➜',
      url: `https://www.google.com/maps/dir/?api=1&origin=${from}&destination=${q}&travelmode=driving` },
  ];
  return links.map(l => `<a class="row" href="${l.url}" target="_blank" rel="noopener">
      <span class="icon-sq" style="background:${l.bg}">${l.mark}</span>
      <span class="row-main"><div class="row-title">${l.name}</div><div class="row-sub">${esc(l.sub)}</div></span>
      <span class="row-trail"><svg class="ext" viewBox="0 0 14 14"><path d="M5 2h7v7M12 2L3 11"/></svg></span>
    </a>`).join('');
}

function bookingFooter(w, people) {
  const f = s => new Date(s + 'T12:00').toLocaleDateString('sl-SI', { day: 'numeric', month: 'numeric' });
  return `Odpre se iskanje za ${f(w.ci)}–${f(w.co)}, ${people} ${people === 1 ? 'oseba' : people === 2 ? 'osebi' : people < 5 ? 'osebe' : 'oseb'}.`;
}

/* ---------- Pogled ---------- */
const discBudget = () => disc.budget ?? limit();
const sliderMin = () => Math.min(80, limit());
const sliderMax = () => Math.max(250, limit());
const sliderPct = v => (v - sliderMin()) / (sliderMax() - sliderMin()) * 100 + '%';
const FILTER_ICON = '<svg viewBox="0 0 24 24"><path d="M4 7h16M7 12h10M10 17h4"/></svg>';

function filterSummary() {
  return [MONTHS[disc.month], `do ${discBudget()} €`, disc.maxHours && `do ${String(disc.maxHours).replace('.', ',')} h`,
    disc.country !== 'all' && disc.country].filter(Boolean).join(' · ');
}

function viewDiscover() {
  if (disc.month == null) disc.month = firstUnplanned();
  return `
    <div class="title-row"><h1 class="large-title">Odkrij</h1>
      <button class="icon-btn" id="openFilters" aria-label="Filtri">${FILTER_ICON}</button></div>
    <p class="subtitle" id="discSummary">${esc(filterSummary())}</p>
    <div class="chips">${TYPES.map(t => `<button class="chip ${t.id === disc.type ? 'active' : ''}" data-dt="${t.id}">${t.name}</button>`).join('')}</div>
    <div id="discResults">${discResults()}</div>`;
}

function openFilters() {
  const o = origin();
  const opt = (v, name, sel) => `<option value="${v}" ${sel ? 'selected' : ''}>${name}</option>`;
  $('#sheet').innerHTML = `<div class="grabber"></div>
    <div class="sheet-nav"><button class="btn-l" id="filReset">Ponastavi</button><h2>Filtri</h2><button class="btn-r" id="cancel">Končano</button></div>
    <div class="sheet-body">
      <div class="list filters" style="margin-top:8px">
        <div class="row field"><label>Mesec</label><select id="monthSel">${MONTHS.map((m, i) => opt(i, m, i === disc.month)).join('')}</select></div>
        <div class="row field"><label>Izhodišče</label><select id="originSel">
          ${o.id === 'gps' ? opt('gps-current', 'Moja lokacija', true) : ''}${ORIGINS.map(x => opt(x.id, x.name, x.id === o.id)).join('')}${opt('gps', o.id === 'gps' ? 'Osveži lokacijo' : 'Uporabi mojo lokacijo')}</select></div>
        <div class="row field"><label>Vožnja</label><select id="hoursSel">${MAX_HOURS.map(h => opt(h.v, h.name, h.v === disc.maxHours)).join('')}</select></div>
        <div class="row field"><label>Država</label><select id="countrySel">${opt('all', 'Vse države')}${COUNTRIES.map(c => opt(c, c, c === disc.country)).join('')}</select></div>
        <div class="row budget-filter">
          <div class="budget-top"><span>Na osebo do</span><b id="budgetVal">${discBudget()} €</b></div>
          <input type="range" id="budgetRange" aria-label="Na osebo do" min="${sliderMin()}" max="${sliderMax()}" step="10" value="${discBudget()}" style="--p:${sliderPct(discBudget())}">
        </div>
      </div>
    </div>`;
  $('#cancel').onclick = closeSheet;
  $('#filReset').onclick = () => { Object.assign(disc, { month: firstUnplanned(), budget: null, maxHours: 0, country: 'all' }); refreshResults(); openFilters(); };
  showSheet();
}

function openDests() {
  const visited = new Set(state.trips.filter(t => t.done && t.destId).map(t => t.destId));
  return DESTINATIONS.filter(d => !visited.has(d.id) && !route(d).local);
}
/* Priporočilo za mesec: v sezoni, še ne v načrtu, vsak mesec drugo */
function pickFeatured(list, m) {
  const planned = new Set(state.trips.map(t => t.destId).filter(Boolean));
  const fresh = list.filter(d => inSeason(d, m) && !planned.has(d.id));
  return fresh.length ? fresh[(m * 7) % fresh.length] : null;
}
const featuredFor = m => pickFeatured(openDests().filter(d => destCost(d) <= limit()).sort((a, b) => destCost(a) - destCost(b)), m);

function discResults() {
  const m = disc.month;
  const planned = new Map(state.trips.map((t, i) => [t.destId, i]).filter(([id, i]) => id && !state.trips[i].done));
  const list = openDests()
    .filter(d => destCost(d) <= discBudget())
    .filter(d => disc.type === 'all' || d.types.includes(disc.type))
    .filter(d => disc.country === 'all' || d.country === disc.country)
    .filter(d => !disc.maxHours || route(d).hours <= disc.maxHours)
    .sort((a, b) => destCost(a) - destCost(b));
  if (!list.length) return `
    <div class="empty"><div class="big">🧭</div><h3>Ni zadetkov</h3><p>Spremeni filtre zgoraj desno.</p></div>`;

  const featured = pickFeatured(list, m);
  const season = list.filter(d => inSeason(d, m) && d !== featured);
  const off = list.filter(d => !inSeason(d, m));
  const showOff = disc.showOff || (!featured && !season.length);

  const card = d => {
    const p = planned.get(d.id);
    const prop = (state.trips[m].proposals || []).find(x => x.dest_id === d.id);
    const im = imgAttrs(d, 'strong');
    return `<button class="dcard ${im.cls}" data-dest="${d.id}" ${im.attrs}>
      <span class="dcard-emoji">${d.emoji}</span>
      ${p != null ? `<span class="dcard-tag">${MONTHS[p].slice(0, 3)}</span>` : prop ? `<span class="dcard-tag">👍 ${prop.votes.length}</span>` : ''}
      <span class="dcard-title">${esc(d.name)}</span>
      <span class="dcard-sub">~${destCost(d)} € · ${fmtHours(route(d).hours)}</span>
    </button>`;
  };
  const f = featured && imgAttrs(featured, 'strong');
  return `
    ${featured ? `<button class="feature ${f.cls}" data-dest="${featured.id}" ${f.attrs}>
        <span class="feature-emoji">${featured.emoji}</span>
        <span class="feature-eyebrow">Priporočamo</span>
        <span class="feature-title">${esc(featured.name)}</span>
        <span class="feature-foot"><b>~${destCost(featured)} €</b> na osebo · ${fmtHours(route(featured).hours)}</span>
      </button>` : ''}
    <div class="dgrid">${season.map(card).join('')}${showOff ? off.map(card).join('') : ''}</div>
    ${off.length && !showOff ? `<button class="big-btn secondary" id="showOff">Pokaži še izven sezone (${off.length})</button>` : ''}
    <p class="section-footer">Cene in časi so ocene. Foto: Wikipedia.</p>`;
}

function refreshResults() {
  const r = document.getElementById('discResults');
  if (r) { r.innerHTML = discResults(); hydrateImages(r); $('#discSummary').textContent = filterSummary(); }
}

/* ---------- Dogodki ---------- */
document.addEventListener('click', e => {
  if (e.target.closest('#openFilters')) return openFilters();
  if (e.target.closest('#showOff')) { disc.showOff = true; return refreshResults(); }
  const dt = e.target.closest('[data-dt]');
  if (dt) {
    disc.type = dt.dataset.dt;
    document.querySelectorAll('[data-dt]').forEach(b => b.classList.toggle('active', b === dt));
    return refreshResults();
  }
  const dd = e.target.closest('[data-dest]');
  if (dd && !e.target.closest('.sheet')) openDest(dd.dataset.dest, disc.month ?? firstUnplanned());
});

document.addEventListener('input', e => {
  if (e.target.id !== 'budgetRange') return;
  disc.budget = +e.target.value;
  e.target.style.setProperty('--p', sliderPct(disc.budget));
  document.getElementById('budgetVal').textContent = disc.budget + ' €';
  refreshResults();
});

document.addEventListener('change', e => {
  const id = e.target.id;
  if (id === 'originSel' && e.target.value !== 'gps-current') setOrigin(e.target.value);
  else if (id === 'monthSel') { disc.month = +e.target.value; refreshResults(); }
  else if (id === 'hoursSel') { disc.maxHours = +e.target.value; refreshResults(); }
  else if (id === 'countrySel') { disc.country = e.target.value; refreshResults(); }
});

/* ---------- Podrobnosti destinacije ---------- */
function openDest(id, m) {
  renderDest(id, m);
  const sh = document.getElementById('sheet');
  sh.querySelector('.sheet-body').scrollTop = 0;
  document.getElementById('backdrop').classList.add('open');
  sh.classList.add('open');
  document.body.style.overflow = 'hidden';
}

function renderDest(id, m) {
  const d = destById(id);
  const trip = state.trips[m];
  const people = trip.people > 1 ? trip.people : 2;
  const w = weekendFor(m, d.nights, trip.date);
  const r = route(d);
  const total = destCost(d);
  const pct = total / limit() * 100;
  const costRows = costs(d).map((c, k) => {
    const ct = CATS[k];
    return `<div class="row"><span class="icon-sq emoji" style="background:${color(ct.color)}">${ct.emoji}</span>
      <span class="row-main">${ct.name}</span><span class="row-trail">~${c} €</span></div>`;
  }).join('');
  const ideaRows = d.ideas.map((t, k) => `<div class="row"><span class="num">${k + 1}</span><span class="row-main">${esc(t)}</span></div>`).join('');
  const months = d.months ? d.months.map(x => MONTHS[x - 1].slice(0, 3)).join(', ') : 'Vse leto';
  const monthOpts = MONTHS.map((name, i) => {
    const t = state.trips[i];
    return `<option value="${i}" ${i === m ? 'selected' : ''}>${name}${t.done ? ' (opravljen)' : t.dest ? ' (' + esc(t.dest) + ')' : ''}</option>`;
  }).join('');

  const sheet = document.getElementById('sheet');
  sheet.innerHTML = `
    <div class="grabber"></div>
    <div class="sheet-nav">
      <button class="btn-l" id="cancel">Zapri</button>
      <h2>${esc(d.name)}</h2><span></span>
    </div>
    <div class="sheet-body">
      <div class="dhero ${imgAttrs(d, 'strong').cls}" ${imgAttrs(d, 'strong').attrs}>
        <span class="dhero-emoji">${d.emoji}</span>
        <div class="dhero-eyebrow">${d.flag} ${esc(d.country)} · ${typeNames(d)}</div>
        <div class="dhero-title">${esc(d.name)}</div>
      </div>
      <p class="photo-credit">Foto: <a href="https://en.wikipedia.org/wiki/${encodeURIComponent(d.wiki)}" target="_blank" rel="noopener">Wikipedia · ${esc(d.wiki)}</a></p>

      <div class="stats3">
        <div><small>Pot</small><b>~${fmtHours(r.hours)}</b><span>${Math.round(r.dist)} km zračno · ${esc(d.transport)}</span></div>
        <div><small>Ostani</small><b>${d.nights === 1 ? '1 noč' : d.nights + ' noči'}</b><span>${d.nights + 1} dni</span></div>
        <div><small>Na osebo</small><b>~${total} €</b><span>${inSeason(d, m) ? 'v sezoni' : 'izven sezone'}</span></div>
      </div>

      <div class="section-header">Kaj doživeti</div>
      <div class="list ideas">${ideaRows}</div>

      <div class="section-header">Okvirni stroški na osebo</div>
      <div class="list with-icons">
        <div class="budget-box">
          <div class="budget-top"><b>~${total} €</b><span>od ${limit()} €</span></div>
          <div class="meter"><i class="${pct > 100 ? 'over' : pct > 85 ? 'warn' : ''}" style="width:${Math.min(100, pct)}%"></i></div>
        </div>
        ${costRows}
      </div>
      <p class="section-footer">Prevoz je ocenjen od izhodišča ${esc(origin().name)}. Najboljši čas: ${months}.</p>

      <div class="section-header">Rezerviraj</div>
      <div class="list with-icons">${bookingLinks(d, w, people)}</div>
      <p class="section-footer">${bookingFooter(w, people)}</p>

      <div class="section-header">Dodaj v načrt</div>
      <div class="list">
        <div class="row field"><label>Mesec</label><select id="destMonth">${monthOpts}</select></div>
      </div>
      ${inGroup() ? (() => {
        const p = (state.trips[m].proposals || []).find(x => x.dest_id === d.id);
        return `<button class="big-btn" id="proposeDest" ${p ? 'disabled' : ''}>${p ? `👍 Že predlagano (${p.votes.length})` : `👍 Predlagaj skupini za ${MONTHS[m].toLowerCase()}`}</button>
          <button class="big-btn secondary" id="addDest">Takoj dodaj v ${MONTHS[m].toLowerCase()}</button>
          <p class="section-footer">Predlog vidijo vsi v skupini in zanj glasujejo.</p>`;
      })() : `<button class="big-btn" id="addDest">Dodaj v ${MONTHS[m].toLowerCase()}</button>`}
    </div>`;

  hydrateImages(sheet);
  document.getElementById('cancel').onclick = closeSheet;
  document.getElementById('destMonth').onchange = e => {
    const y = sheet.querySelector('.sheet-body').scrollTop;
    renderDest(id, +e.target.value);
    sheet.querySelector('.sheet-body').scrollTop = y;
  };
  document.getElementById('addDest').onclick = () => addDestToMonth(d, m, w);
  const pb = document.getElementById('proposeDest');
  if (pb) pb.onclick = () => { pb.disabled = true; proposeDest(d, m); };
}

async function addDestToMonth(d, m, w) {
  const t = state.trips[m];
  if (t.dest && t.destId !== d.id &&
      !confirm(`${MONTHS[m]} že ima destinacijo "${t.dest}". Jo zamenjam z "${d.name}"?`)) return;
  if (inGroup()) {
    try {
      await rpc('update_trip', { p_token: cloud.token, p_month: m, p_dest: d.name, p_dest_id: d.id, p_date: t.date || w.ci, p_done: t.done });
      await refreshGroup();
      closeSheet(); disc.month = m; render();
      toast(`${d.name} → ${MONTHS[m].toLowerCase()}`);
    } catch (e) { toast(errText(e)); }
    return;
  }
  t.dest = d.name;
  t.destId = d.id;
  if (!t.date) t.date = w.ci;
  savePlan();
  closeSheet();
  disc.month = m;
  render();
  toast(`${d.name} → ${MONTHS[m].toLowerCase()}`);
}

/* Rezervacijski del v urejanju vikenda (app.js) */
function tripReservation(trip, m) {
  const d = trip.destId && destById(trip.destId);
  if (!d) return '';
  const people = Math.max(1, trip.people);
  const w = weekendFor(m, d.nights, trip.date);
  return `<div class="section-header">Rezerviraj · ${esc(d.name)}</div>
    <div class="list with-icons">${bookingLinks(d, w, people)}</div>
    <p class="section-footer">${bookingFooter(w, people)} Okvirna ocena: ~${destCost(d)} € na osebo.</p>`;
}

/* ---------- Toast ---------- */
function toast(msg) {
  document.querySelectorAll('.toast').forEach(t => t.remove());
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = `<span class="check"><svg viewBox="0 0 12 12"><path d="M2 6.5l2.5 2.5L10 3"/></svg></span>${esc(msg)}`;
  document.body.appendChild(el);
  requestAnimationFrame(() => el.classList.add('show'));
  setTimeout(() => { el.classList.remove('show'); setTimeout(() => el.remove(), 300); }, 2200);
}
