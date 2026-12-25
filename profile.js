/* ===== Rebirth · profil in prijava =====
   Profil = uporabniško ime + 16-mestna osebna koda. Koda deluje kot geslo, zato je prijatelji nikoli ne vidijo.
   Naprava ostane prijavljena, dokler se uporabnik ne odjavi ali izbriše aplikacije. */
const PROFILE_KEY = 'rebirth-profile-v1';
const profile = (() => {
  try {
    const p = JSON.parse(localStorage.getItem(PROFILE_KEY));
    if (p && p.code) return p;
  } catch (e) { /* prazno */ }
  return { code: null, name: '', dirty: false };
})();
const persistProfile = () => localStorage.setItem(PROFILE_KEY, JSON.stringify(profile));

const cleanCode = s => String(s).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 16);
const fmtCode = s => (cleanCode(s).match(/.{1,4}/g) || []).join('-');
const planUsed = trips => trips.some(t => t.dest || t.date || t.done || t.expenses.length || (t.story || '').trim());

/* ---------- Osebni načrt ↔ baza ---------- */
const personalTrips = () => soloTrips || state.trips;
function setPersonalTrips(trips) {
  if (soloTrips) soloTrips = trips; else state.trips = trips;
  localStorage.setItem(STORE_KEY, JSON.stringify({ ...state, trips }));
}

let planTimer = null, planRev = 0;
function planChanged() {
  if (!profile.code) return;
  profile.dirty = true; planRev++; persistProfile();
  clearTimeout(planTimer);
  planTimer = setTimeout(() => pushPlan().catch(() => {}), 800);
}
async function pushPlan() {
  const rev = planRev, code = profile.code;
  await rpc('profile_save_plan', { p_profile: code, p_plan: personalTrips() });
  if (rev === planRev && code === profile.code) { profile.dirty = false; persistProfile(); }
}

/* Podatki profila s strežnika: ime, osebni načrt in skupina */
async function applyProfile(p) {
  profile.name = p.name;
  if (p.limit && p.limit !== state.limit) { state.limit = p.limit; save(); }
  if (Array.isArray(p.plan) && p.plan.length === 12 && !profile.dirty) setPersonalTrips(p.plan);
  else if (profile.dirty || planUsed(personalTrips())) { profile.dirty = true; pushPlan().catch(() => {}); }
  persistProfile();
  if (!cloud.token && p.groups.length) { cloud.token = p.groups[0].token; persistCloud(); await refreshGroup({ silent: true }); }
  await loadGroups();
}

async function syncProfile() {
  const code = profile.code;
  if (!code) return;
  try {
    const p = await rpc('profile_get', { p_profile: code });
    if (code !== profile.code) return;
    const before = JSON.stringify([profile.name, state.trips, limit()]);
    await applyProfile(p);
    if (tab !== 'chat' && before !== JSON.stringify([profile.name, state.trips, limit()])) render();
  } catch (e) {
    if (e.message === 'invalid_profile' && code === profile.code) {
      profile.code = null; localStorage.removeItem(PROFILE_KEY);
      closeSheet(); cloud.groups = []; leaveGroup(); showAuth('new');
      toast('Ta profil ne obstaja več');
    }
  }
}

/* ---------- Prijavna stran ---------- */
let pendingJoin = '';

function showAuth(mode) {
  document.body.classList.add('auth-mode');
  window.scrollTo(0, 0);
  const box = $('#auth');
  const ios = /iPhone|iPad|iPod/.test(navigator.userAgent) && !navigator.standalone;
  const hero = (title, text) => `
    <img class="auth-icon" src="icon.svg" alt="">
    <h1>${title}</h1>
    <p class="auth-lead">${text}</p>`;

  if (mode === 'show') {
    box.innerHTML = `
      ${hero(`Živjo, ${esc(profile.name)}!`, 'To je tvoja osebna koda. Z njo se prijaviš na novem telefonu ali po ponovni namestitvi.')}
      <div class="card auth-code" id="authCode">${fmtCode(profile.code)}</div>
      <button class="big-btn secondary" id="authCopy">Kopiraj kodo</button>
      <p class="auth-warn"><b>Shrani jo zdaj</b>, npr. v beležke. Če jo izgubiš, profila ne moremo obnoviti. Ne deli je z nikomer: kdor jo ima, se lahko prijavi kot ti.</p>
      <button class="big-btn" id="authGo">Kodo sem shranil/a</button>`;
    $('#authCopy').onclick = () => copyText(fmtCode(profile.code), 'Koda kopirana');
    $('#authGo').onclick = enterApp;
    return;
  }

  const isNew = mode === 'new';
  box.innerHTML = `
    ${hero('Rebirth', 'En vikend na mesec. Nova destinacija. Nova zgodba.')}
    ${pendingJoin ? `<p class="auth-invite">👥 Povabljen/a si v skupino <b>${esc(pendingJoin)}</b></p>` : ''}
    <form id="authForm">
      <div class="list"><div class="row">
        ${isNew
          ? '<input id="authInput" aria-label="Uporabniško ime" placeholder="Uporabniško ime" maxlength="40" autocomplete="nickname">'
          : '<input id="authInput" class="code" aria-label="Osebna koda" placeholder="XXXX-XXXX-XXXX-XXXX" maxlength="24" autocomplete="off" autocapitalize="characters" spellcheck="false">'}
      </div></div>
      <p class="auth-error" id="authError" role="alert"></p>
      <button class="big-btn" id="authGo">${isNew ? 'Ustvari profil' : 'Prijava'}</button>
    </form>
    <button class="auth-switch" id="authSwitch">${isNew ? 'Že imam osebno kodo' : 'Nimam kode, ustvari nov profil'}</button>
    <p class="auth-note">${isNew ? 'Brez e-pošte in gesla. Ime mora biti edinstveno, vidijo ga prijatelji v tvoji skupini.' : 'Kodo si dobil/a, ko si ustvaril/a profil. Najdeš jo tudi v aplikaciji na drugi napravi pod svojim profilom.'}</p>
    ${ios ? '<p class="auth-note">📲 Na iPhonu aplikacijo najprej dodaj na začetni zaslon (Deli → Dodaj na začetni zaslon) in se prijavi tam, da ostaneš prijavljen/a.</p>' : ''}`;

  const input = $('#authInput'), btn = $('#authGo'), err = $('#authError');
  if (!isNew) input.oninput = () => {
    if (input.selectionStart === input.value.length) input.value = fmtCode(input.value);
  };
  $('#authSwitch').onclick = () => showAuth(isNew ? 'code' : 'new');
  $('#authForm').onsubmit = async e => {
    e.preventDefault();
    if (btn.disabled) return;
    const val = isNew ? input.value.trim() : cleanCode(input.value);
    if (isNew && !val) { err.textContent = 'Vpiši uporabniško ime.'; return input.focus(); }
    if (!isNew && val.length !== 16) { err.textContent = 'Koda ima 16 znakov.'; return input.focus(); }
    err.textContent = '';
    btn.disabled = true; btn.textContent = isNew ? 'Ustvarjam …' : 'Prijavljam …';
    try {
      const p = isNew ? await rpc('profile_create', { p_name: val }) : await rpc('profile_get', { p_profile: val });
      profile.code = isNew ? p.code : val;
      profile.dirty = false;
      await applyProfile({ groups: [], plan: null, ...p });
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
      if (isNew) showAuth('show'); else enterApp();
    } catch (ex) {
      err.textContent = errText(ex);
      btn.disabled = false; btn.textContent = isNew ? 'Ustvari profil' : 'Prijava';
    }
  };
}

function enterApp() {
  document.body.classList.remove('auth-mode');
  $('#auth').innerHTML = '';
  tab = 'home';
  window.scrollTo(0, 0);
  render();
  fetchMessages();
  prefetchImages();
  const code = pendingJoin;
  pendingJoin = '';
  const mine = cloud.groups.find(g => g.code === code);
  if (mine) { go('chat'); switchGroup(mine.token); }
  else if (code) openGroupSheet('join', code);
}

/* ---------- Profil v aplikaciji ---------- */
const myAvatar = () => avatar((inGroup() && memberById(myId())) || { name: profile.name || '?', color: 1 }, 'md');
const profileBtnHTML = () => `<button class="profile-btn" id="openProfile" aria-label="Moj profil">${myAvatar()}</button>`;
document.addEventListener('click', e => { if (e.target.closest('#openProfile')) openProfileSheet(); });

function openProfileSheet() {
  const sh = $('#sheet');
  const hidden = '••••-••••-••••-••••';
  sh.innerHTML = `
    <div class="grabber"></div>
    <div class="sheet-nav"><button class="btn-l" id="cancel">Prekliči</button><h2>Moj profil</h2><button class="btn-r" id="profSave">Shrani</button></div>
    <div class="sheet-body">
      <div class="section-header" style="margin-top:8px">Uporabniško ime</div>
      <div class="list"><div class="row field"><label for="profName">Ime</label><input id="profName" maxlength="40" value="${esc(profile.name)}"></div></div>
      <p class="section-footer">To ime vidijo prijatelji v skupini. Vsako ime je lahko zasedeno samo enkrat.</p>
      <p class="section-footer" id="profErr" role="alert" style="color:var(--red)"></p>

      <div class="section-header">Osebna koda</div>
      <div class="card auth-code" id="profCode">${hidden}</div>
      <div class="list" style="margin-top:10px">
        <button class="row" id="profShow"><span class="row-main" style="color:var(--blue)">Prikaži kodo</span></button>
        <button class="row" id="profCopy"><span class="row-main" style="color:var(--blue)">Kopiraj kodo</span></button>
      </div>
      <p class="section-footer">S to kodo se prijaviš na drugi napravi. Ne deli je z nikomer: kdor jo ima, se lahko prijavi kot ti.</p>

      ${pushRowHTML()}

      <div class="section-header"></div>
      <div class="list"><button class="row danger" id="profOut">Odjava</button></div>
    </div>`;
  $('#cancel').onclick = closeSheet;
  $('#profShow').onclick = e => {
    const show = $('#profCode').textContent === hidden;
    $('#profCode').textContent = show ? fmtCode(profile.code) : hidden;
    e.currentTarget.firstElementChild.textContent = show ? 'Skrij kodo' : 'Prikaži kodo';
  };
  $('#profCopy').onclick = () => copyText(fmtCode(profile.code), 'Koda kopirana');
  bindPushRow();
  $('#profOut').onclick = logout;
  $('#profSave').onclick = async () => {
    const name = $('#profName').value.trim();
    if (!name) return $('#profName').focus();
    if (name === profile.name) return closeSheet();
    const btn = $('#profSave'); btn.disabled = true;
    try {
      profile.name = await rpc('profile_rename', { p_profile: profile.code, p_name: name }); persistProfile();
      await refreshGroup({ silent: true });
      closeSheet(); render(); toast('Ime shranjeno');
    } catch (e) { $('#profErr').textContent = errText(e); btn.disabled = false; $('#profName').focus(); }
  };
  sh.querySelector('.sheet-body').scrollTop = 0;
  $('#backdrop').classList.add('open');
  sh.classList.add('open');
  document.body.style.overflow = 'hidden';
}

async function logout() {
  if (!confirm('Se želiš odjaviti? Za ponovno prijavo boš potreboval/a svojo osebno kodo. Brez nje se ne moreš vrniti v ta profil.')) return;
  if (profile.dirty) {
    try { await pushPlan(); }
    catch (e) { if (!confirm('Zadnje spremembe osebnega načrta še niso shranjene v bazo (ni povezave). Se vseeno odjavim in jih izgubim?')) return; }
  }
  await Promise.race([pushDisable().catch(() => {}), new Promise(r => setTimeout(r, 4000))]);
  clearTimeout(planTimer);
  profile.code = null; cloud.token = null; // odgovori, ki so še na poti, ne smejo ničesar več zapisati
  Object.keys(localStorage).filter(k => [PROFILE_KEY, GROUP_KEY, STORE_KEY, PUSH_KEY, 'rebirth-name'].includes(k) || k.startsWith('rebirth-chat-read-'))
    .forEach(k => localStorage.removeItem(k));
  location.reload();
}

// Odjava v enem zavihku brskalnika velja tudi v drugih
window.addEventListener('storage', e => { if (e.key === PROFILE_KEY && !e.newValue && profile.code) location.reload(); });
// Povabilo, odprto, ko aplikacija že teče
window.addEventListener('hashchange', () => { if (location.hash.startsWith('#join=')) location.reload(); });
