/* ===== Rebirth · potisna obvestila =====
   Na iPhonu delujejo samo, ko je aplikacija dodana na začetni zaslon (iOS 16.4 ali novejši). */
const PUSH_KEY = 'rebirth-push'; // 'on' = uporabnik jih želi na tej napravi, 'later' = vabilo je zaprl
const pushSupported = () => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window;
const pushOn = () => pushSupported() && Notification.permission === 'granted' && localStorage.getItem(PUSH_KEY) === 'on';
const isIOS = () => /iPhone|iPad|iPod/.test(navigator.userAgent);

const keyBytes = s => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));

async function pushRegister() {
  const reg = await Promise.race([navigator.serviceWorker.ready, new Promise((_, no) => setTimeout(() => no(new Error('sw')), 8000))]);
  const key = keyBytes(await rpc('push_key'));
  let sub = await reg.pushManager.getSubscription();
  if (sub && sub.options.applicationServerKey && String(new Uint8Array(sub.options.applicationServerKey)) !== String(key)) {
    await sub.unsubscribe(); sub = null;
  }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: key });
  const j = sub.toJSON();
  await rpc('push_save', { p_profile: profile.code, p_endpoint: j.endpoint, p_p256dh: j.keys.p256dh, p_auth: j.keys.auth });
}

async function pushEnable() {
  if (!pushSupported()) {
    toast(isIOS() ? 'Najprej dodaj aplikacijo na začetni zaslon' : 'Ta brskalnik ne podpira obvestil');
    return false;
  }
  // Dovoljenje mora biti prvi korak po dotiku, sicer ga iPhone zavrne
  if (await Notification.requestPermission() !== 'granted') {
    toast('Obvestila dovoli v nastavitvah telefona');
    return false;
  }
  toast('Vklapljam obvestila …');
  try {
    await pushRegister();
    localStorage.setItem(PUSH_KEY, 'on');
    toast('Obvestila so vklopljena');
    return true;
  } catch (e) { toast(e.message === 'offline' ? errText(e) : 'Obvestil ni bilo mogoče vklopiti'); return false; }
}

async function pushDisable() {
  localStorage.setItem(PUSH_KEY, 'later');
  if (!pushSupported()) return;
  const reg = await navigator.serviceWorker.getRegistration();
  const sub = reg && await reg.pushManager.getSubscription();
  if (!sub) return;
  await rpc('push_remove', { p_profile: profile.code, p_endpoint: sub.endpoint }).catch(() => {});
  await sub.unsubscribe().catch(() => {});
}

/* Ob zagonu osveži naročnino (telefon jo lahko sam zamenja) */
const pushSync = () => { if (profile.code && pushOn()) pushRegister().catch(() => {}); };

/* Ko si v aplikaciji, obvestila niso več potrebna */
async function clearNotes() {
  if (!pushOn() || document.visibilityState !== 'visible') return;
  const reg = await navigator.serviceWorker.getRegistration();
  if (reg && reg.getNotifications) (await reg.getNotifications()).forEach(n => n.close());
}
document.addEventListener('visibilitychange', clearNotes);

/* ---------- Prikaz ---------- */
const pushRowHTML = () => `
  <div class="section-header">Obvestila</div>
  <div class="list"><div class="row"><span class="row-main">Obvestila na tej napravi</span>
    <input type="checkbox" class="ios-toggle" id="pushToggle" aria-label="Obvestila na tej napravi" ${pushOn() ? 'checked' : ''}></div></div>
  <p class="section-footer">Nova sporočila, predlogi in novi člani skupine.</p>`;
function bindPushRow() {
  const t = $('#pushToggle');
  t.onchange = async () => {
    t.disabled = true;
    if (t.checked) t.checked = await pushEnable();
    else { await pushDisable(); toast('Obvestila so izklopljena'); }
    t.disabled = false;
  };
}

/* Vabilo v zavihku Skupina: samo enkrat, dokler ga ne zapreš */
const pushInviteHTML = () => pushSupported() && Notification.permission === 'default' && !localStorage.getItem(PUSH_KEY) ? `
  <div class="card push-invite" id="pushInvite"><span>🔔 Ne zamudi sporočil</span>
    <button class="pick" id="pushYes">Vklopi</button><button class="push-x" id="pushNo" aria-label="Zapri">✕</button></div>` : '';
document.addEventListener('click', async e => {
  if (e.target.closest('#pushNo')) { localStorage.setItem(PUSH_KEY, 'later'); $('#pushInvite').remove(); }
  if (e.target.closest('#pushYes')) { await pushEnable(); const b = $('#pushInvite'); if (b && Notification.permission !== 'default') b.remove(); }
});

/* Dotik obvestila odpre pravi zavihek */
async function openFromNote(where, g, m = '') {
  if (!profile.code || !['chat', 'year'].includes(where)) return;
  if ($('#sheet').classList.contains('open')) closeSheet();
  if (tab !== where) go(where);
  let ok = null;
  if (g && !(cloud.data && cloud.data.group.id === g)) { // obvestilo iz druge moje skupine
    if (!cloud.groups.some(x => x.id === g)) await loadGroups();
    const other = cloud.groups.find(x => x.id === g);
    if (other) ok = await switchGroup(other.token);
  }
  if (ok === null) { ok = await refreshGroup({ silent: true }); fetchMessages(); }
  if (ok && where === 'year' && tab === 'year' && m !== '' && MONTHS[+m]) openSheet(+m); // predlog: odpri njegov mesec
}
if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { if (e.data && e.data.go) openFromNote(e.data.go, e.data.g, e.data.m); });
