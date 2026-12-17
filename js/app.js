// Simple Water Town — app controller: game rules + 2D board + UI.
import {
  GRID, TIERS, PLANTS, PLANT_MAP, SHINY_CHANCE, BOTTLE_PRESETS, BOTTLE_ICONS,
  habitatText, REALMS, REALM_MAP, REALM_ORDER, REALM_TIPS, SPROUT_EVERY_ML, PERFECT_MIN, PERFECT_MAX,
  DECOR, DECOR_MAP, characterOf, SIP_ID, SIP_ML,
} from './data.js';
import { createTutorial } from './tutorial.js';
import * as G from './game.js';
import { t, L, setLang, getLang, fmtTime, fmtDay } from './i18n.js';
import { Board, preloadIcons, iconURL } from './board.js';
import { PLANT_ART } from './plantArt.js';
import { bottleSVG, ICON, DECOR_ICON } from './icons.js';
import { $, $$, esc, openSheet, openModal, closeAll, confirmBox, toast, confetti, haptic } from './ui.js';
let tut = null; // the running beginner's tutorial, if any
const tutEmit = (evt) => tut?.emit(evt);
import { showLoader, hideLoader } from './loader.js';

/* ================================================================ store */
// Own storage keys so this app never touches Water Town's save on the same github.io domain.
const KEY = 'simplewatertown.v1';
const OFFSET_KEY = 'simplewatertown.offset';
const params = new URLSearchParams(location.search);
const DEBUG = params.has('debug');
let offset = 0;
try { offset = DEBUG ? Number(localStorage.getItem(OFFSET_KEY) || 0) : 0; } catch { offset = 0; }
const now = () => Date.now() + offset;

let state;
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return G.migrate(JSON.parse(raw));
  } catch (e) { console.warn('load failed', e); }
  return null;
}
function save() {
  try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { console.warn('save failed', e); }
}

/* ================================================================ globals */
let board;
let activeTab = 'city';
let mode = 'view';
let placing = null;
let selected = null;
let lastType = 'water';
let diaryPane = 'diary';
let dexRealm = null;
let dexShiny = false;
let calMonth = null;
let shopRealm = null;

const today = () => G.dayKey(now());
const realmId = () => (state.activeRealm && G.unlockedRealms(state).includes(state.activeRealm) ? state.activeRealm : 'town');
const R = () => G.realmView(state, realmId());
const habText = (h, realm = realmId()) => L(habitatText(h, realm));
const plantName = (id) => L(PLANT_MAP[id].name);
function plantImg(id, cls = '', shiny = false) {
  if (!shiny) return `<img class="pi ${cls}" src="${iconURL(id)}" alt="" />`;
  const { light, dark } = PLANT_ART[id];
  // Relative CSS mask URLs would otherwise resolve from the stylesheet's directory.
  const mask = new URL(iconURL(id), document.baseURI).href;
  return `<span class="pi pi-shiny ${cls}" aria-hidden="true"
    style="--mask:url('${esc(mask)}');background:linear-gradient(${light},${dark})"></span>`;
}
const shinyHint = () => t('shinyHint', { pct: SHINY_CHANCE * 100 });
const shinyBadge = () => `<span class="shiny-badge">${ICON.shine}${t('shiny')}</span>`;
const REALM_ICON = { town: 'clover', forest: 'monstera', sea: 'kelp' };
const realmImg = (id) => `<img class="ri" src="assets/plants/${REALM_ICON[id]}.png" alt="" />`;
const TIER_ICON = { dry: 'cactus', low: '_sprout', good: 'clover', lush: 'waterlily' };
const tierImg = (k) => `<img class="ri" src="assets/plants/${TIER_ICON[k]}.png" alt="" />`;
const tiles = (n) => t('tilesN', { n });
// the gardener's resting pose (frame 0 of the sheet), as a picture
function charPic(realm, cls = '') {
  const c = characterOf(realm);
  if (!c) return '';
  return `<span class="char-pic ${cls}" role="img" aria-label="${esc(L(c.name))}" style="background-image:url('${c.sheet}');aspect-ratio:${c.frameW}/${c.frameH}"></span>`;
}

/* ================================================================ start */
export async function startApp() {
  state = load();
  if (!state) state = G.createInitialState(now(), getLang());
  setLang(state.lang);
  const res = G.processDays(state, now());
  save();
  await preloadIcons();

  $('#app').hidden = false;
  board = new Board($('#cityCanvas'), { onTap, insets: boardInsets, onView: (zoomed) => { const b = $('#zoomFitBtn'); if (b && b.hidden === zoomed) b.hidden = !zoomed; } });
  renderStatic();
  bindStatic();
  renderAll();

  window.addEventListener('wt:ready', () => {
    board.resize();
    board.enter(500);
    dayNews(res);
    if (!state.welcomed) showWelcome();
    else if (!maybeMorningReview()) maybeRealmIntro();
  }, { once: true });

  setInterval(checkDay, 30000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) checkDay(); });
}

// keep the board clear of the info card at the top and the drink button at the bottom
function boardInsets() {
  const view = $('#view-city').getBoundingClientRect();
  const hud = $('#hud').getBoundingClientRect();
  const btn = $('#drinkBtn').getBoundingClientRect();
  return { top: Math.max(0, hud.bottom - view.top), bottom: Math.max(90, view.bottom - (btn.top || view.bottom - 90)) };
}

function checkDay() {
  renderThirstIcon();
  if (today() === state.lastProcessed) { board.sync(R(), now()); renderHUD(); renderThirst(); return; }
  const r = G.processDays(state, now());
  save();
  renderAll();
  dayNews(r);
  maybeMorningReview();
}

/* ================================================================ static UI */
function renderStatic() {
  $$('[data-i18n]').forEach((el) => { el.textContent = t(el.dataset.i18n); });
  $('#langBtn').textContent = getLang() === 'zh' ? 'EN' : '中';
  if (board) board.labels.clear = t('tapToClear');
  $('#settingsBtn').innerHTML = ICON.gear;
  $('#settingsBtn').setAttribute('aria-label', t('settings'));
  const tabs = { city: ICON.city, diary: ICON.book, shop: ICON.shop };
  $$('.tab').forEach((b) => {
    const k = b.dataset.tab;
    const dot = b.querySelector('.tab-dot');
    b.innerHTML = `${tabs[k]}<span>${t('tab' + k[0].toUpperCase() + k.slice(1))}</span>`;
    if (dot) b.appendChild(dot);
  });
  $('#cameraBtn').innerHTML = ICON.camera; $('#cameraBtn').setAttribute('aria-label', t('camera'));
  $('#zoomInBtn').innerHTML = ICON.plus; $('#zoomInBtn').setAttribute('aria-label', t('zoomIn'));
  $('#zoomOutBtn').innerHTML = ICON.minus; $('#zoomOutBtn').setAttribute('aria-label', t('zoomOut'));
  $('#zoomFitBtn').innerHTML = ICON.fit; $('#zoomFitBtn').setAttribute('aria-label', t('zoomFit'));
  $('#drinkBtn').innerHTML = `${ICON.dropLine}<span>${t('drink')}</span>`;
}

function bindStatic() {
  $('#tabbar').addEventListener('click', (e) => { const b = e.target.closest('.tab'); if (b) switchTab(b.dataset.tab); });
  $('#langBtn').addEventListener('click', () => changeLang(getLang() === 'zh' ? 'en' : 'zh'));
  $('#settingsBtn').addEventListener('click', openSettings);
  $('#drinkBtn').addEventListener('click', () => { haptic(); openDrink(); });
  $('#cameraBtn').addEventListener('click', takePhoto);
  $('#zoomInBtn').addEventListener('click', () => { haptic(6); board.zoomStep(1); });
  $('#zoomOutBtn').addEventListener('click', () => { haptic(6); board.zoomStep(-1); });
  $('#zoomFitBtn').addEventListener('click', () => { haptic(6); board.resetView(); });
  $('#drinkNudge').addEventListener('click', () => { haptic(); openDrink(); });
  $('#coinChip').addEventListener('click', () => switchTab('shop'));
  $('#view-shop').addEventListener('click', onShopClick);
  $('#hudCard').addEventListener('click', (e) => { const b = e.target.closest('[data-realm]'); if (b) onRealmArrow(b.dataset.realm); });
  $('#view-diary').addEventListener('click', onDiaryClick);
  $('#infoCard').addEventListener('click', onInfoClick);
  $('#placeBar').addEventListener('click', onPlaceBarClick);
}

function switchTab(tab) {
  if (mode === 'place' && tab !== 'city') exitPlace();
  activeTab = tab;
  $$('.tab').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  $$('.view').forEach((v) => v.classList.toggle('active', v.id === `view-${tab}`));
  if (tab === 'diary') { dexRealm = realmId(); renderDiary(); markReviewSeen(); }
  if (tab === 'shop') { shopRealm = realmId(); renderShop(); }
  if (tab === 'city') board.resize();
  else deselect();
}

function changeLang(lang) {
  setLang(lang);
  state.lang = lang;
  save();
  renderStatic();
  renderAll();
  if (placing) renderPlaceBar();
}

function renderAll() {
  if (placing && !R().plants.some((p) => p.id === placing.id && !p.dead)) exitPlace();
  if (selected) renderInfo();
  renderHUD();
  renderThirst();
  renderThirstIcon();
  board.sync(R(), now());
  board.layout();
  $('#diaryDot').hidden = !hasUnseenReview();
  if (activeTab === 'diary') renderDiary();
  if (activeTab === 'shop') renderShop();
}

function renderCoins() {
  const n = Math.floor(state.coins * 10) / 10;
  $('#coinChip').innerHTML = `${ICON.coin}<b>${n}</b>`;
  $('#coinChip').setAttribute('aria-label', `${t('coins')} ${n}`);
}

function renderHUD() {
  renderCoins();
  const st = G.dayStats(state, today());
  const ratio = st.eff / state.goal;
  const tier = G.hydrationTier(state, now());
  const scale = 1.6;
  const fill = Math.min(1, ratio / scale) * 100;
  const sprout = Math.min(1, R().sproutProgress / SPROUT_EVERY_ML) * 100;
  const rid = realmId();
  const hint = rid === 'town' ? t('tierHint_' + tier) : L(REALM_TIPS[rid][tier]);
  $('#hudCard').innerHTML = `
    ${realmArrowsHTML()}
    <div>
      <div class="hud-today">${t('todayProgress')}</div>
      <div class="hud-amount">${Math.round(st.eff)} <small>/ ${state.goal} ml</small></div>
    </div>
    <div class="tier-chip" title="${esc(t('hydration'))}">${tierImg(tier)} ${esc(L(TIERS[tier].name))}</div>
    <div class="liquid" aria-label="${Math.round(ratio * 100)}%">
      <div class="liquid-perfect" style="left:${(PERFECT_MIN / scale) * 100}%;width:${((PERFECT_MAX - PERFECT_MIN) / scale) * 100}%"></div>
      <div class="liquid-fill" style="width:${fill}%"></div>
      <div class="liquid-label">${Math.round(ratio * 100)}%</div>
    </div>
    <div class="hud-sub"><span>${esc(hint)}</span>
      <span class="hud-sprout" role="img" aria-label="${t('nextSprout')} ${Math.round(sprout)}%"><img class="ri" src="assets/plants/_sprout.png" alt="" /><span class="mini-bar"><i style="width:${sprout}%"></i></span></span></div>
    ${landHUD()}`;
  requestAnimationFrame(() => board.layout());
}

function landHUD() {
  const lp = G.landProgress(R());
  const size = tiles(lp.size);
  const rm = REALM_MAP[realmId()];
  const tag = `<b class="realm-tag">${realmImg(rm.id)} ${esc(L(rm.short))}</b>`;
  if (lp.done) return `<div class="hud-land"><span>${tag} ${esc(t(REALM_ORDER.indexOf(rm.id) < REALM_ORDER.length - 1 ? 'landDone' : 'landDoneLast', { size }))}</span></div>`;
  return `<div class="hud-land"><span>${tag} ${esc(t('landLine', { size, n: Math.ceil(lp.remaining) }))}</span>
    <span class="mini-bar land"><i style="width:${lp.frac * 100}%"></i></span></div>`;
}

/* ---------------------------------------------------------------- realms (領地) */
function realmArrowsHTML() {
  const i = REALM_ORDER.indexOf(realmId());
  const open = G.unlockedRealms(state);
  const btn = (id, dir) => {
    if (!id) return '';
    const ok = open.includes(id);
    return `<button class="realm-arrow ${dir}${ok ? '' : ' locked'}" data-realm="${id}" aria-label="${esc(L(REALM_MAP[id].name))}">
      ${dir === 'left' ? ICON.chevL : ''}${ok ? realmImg(id) : ICON.lock}${dir === 'right' ? ICON.chevR : ''}</button>`;
  };
  return btn(REALM_ORDER[i - 1], 'left') + btn(REALM_ORDER[i + 1], 'right');
}

function onRealmArrow(id) {
  if (G.unlockedRealms(state).includes(id)) { switchRealm(id); return; }
  const req = G.realmRequirement(state, id);
  toast(t('realmLocked', {
    prev: L(REALM_MAP[req.prev].name), name: L(REALM_MAP[id].name),
    need: tiles(req.need), size: tiles(req.size),
  }), { icon: ICON.lock, ms: 3600 });
}

function switchRealm(id) {
  if (mode === 'place') exitPlace();
  deselect();
  state.activeRealm = id;
  save();
  haptic(15);
  renderAll();
  const rm = REALM_MAP[id];
  const el = $('#realmTitle');
  el.innerHTML = `${realmImg(id)}<span>${esc(L(rm.name))}</span>`;
  el.hidden = false;
  el.classList.remove('animate__fadeOut'); el.classList.add('animate__animated', 'animate__zoomIn');
  clearTimeout(switchRealm.timer);
  switchRealm.timer = setTimeout(() => {
    el.classList.remove('animate__zoomIn'); el.classList.add('animate__fadeOut');
    setTimeout(() => { el.hidden = true; }, 600);
  }, 1300);
}

function maybeRealmIntro() {
  state.realmIntroSeen ||= {};
  const id = G.unlockedRealms(state).find((r) => r !== 'town' && !state.realmIntroSeen[r]);
  if (!id) return false;
  const rm = REALM_MAP[id];
  const m = openModal(`
    <div class="realm-intro">
      ${charPic(id, 'ri-char animate__animated animate__bounceIn')}
      <div class="ri-kicker">${t('realmNew')}</div>
      <h2>${esc(L(rm.name))}</h2>
      <p>${esc(L(rm.desc))}</p>
      <p class="note" style="text-align:left"><b>${esc(t('meet', { name: L(characterOf(id).name) }))}</b> ${esc(L(characterOf(id).intro))}</p>
      <p class="note" style="text-align:left">${esc(t('realmIntroHow'))}</p>
    </div>
    <div class="row"><button class="btn ghost block" data-close>${t('later')}</button>
    <button class="btn primary block" data-a="go">${t('realmGo')}</button></div>`, { onClose: () => { state.realmIntroSeen[id] = true; save(); setTimeout(maybeRealmIntro, 300); } });
  m.el.addEventListener('click', (e) => {
    if (!e.target.closest('[data-a="go"]')) return;
    m.close();
    switchTab('city');
    switchRealm(id);
  });
  return true;
}

/* ---------------------------------------------------------------- too long without water */
function fmtDuration(ms) {
  const h = Math.floor(ms / 3600e3); const m = Math.floor((ms % 3600e3) / 60e3);
  return m ? t('durHM', { h, m }) : t('durH', { h });
}
let iconWasThirsty = null;
function renderThirstIcon() {
  const info = G.thirstInfo(state, now());
  const on = info.overdue;
  document.body.classList.toggle('thirsty-mode', on);
  const nudge = $('#drinkNudge');
  nudge.hidden = !on;
  if (on) nudge.innerHTML = `<img src="icons/icon-thirsty.svg" alt="" />${esc(t('nudge', { t: fmtDuration(info.since) }))}`;
  document.title = on ? `${t('titleThirsty')} · ${t('appName')}` : t('appName');
  if (iconWasThirsty === on) return;
  iconWasThirsty = on;
  const fav = $('#favicon');
  if (fav) fav.href = on ? 'icons/icon-thirsty.svg' : 'icons/icon.svg';
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', on ? '#ffd84d' : '#e8e8e8');
  try {
    if (on && navigator.setAppBadge) navigator.setAppBadge().catch(() => {});
    if (!on && navigator.clearAppBadge) navigator.clearAppBadge().catch(() => {});
  } catch { /* not supported */ }
}

function renderThirst() {
  const withered = R().plants.filter((p) => !p.stored && p.dead && !p.rotten).length;
  const n = R().plants.filter((p) => !p.stored && G.plantStatus(R(), p, now()).warn).length;
  const el = $('#thirstBanner');
  el.hidden = n === 0 && withered === 0;
  if (withered) el.innerHTML = `<span class="bang">!</span>${esc(t('witheredBanner', { n: withered }))}`;
  else if (n) el.innerHTML = `<span class="bang">!</span>${esc(t('plantsThirsty', { n }))}`;
  renderLimit();
}

// Water intoxication: red warning when today's total gets within 1000 ml of the daily cap
function renderLimit() {
  const info = G.limitInfo(state, now());
  const el = $('#limitBanner');
  el.hidden = !info.warn;
  if (info.warn) {
    el.innerHTML = `<span class="bang">!</span><span>${esc(info.over ? t('limitOver', { today: info.today, limit: info.limit }) : t('limitWarn', { today: info.today, limit: info.limit, left: info.left }))}</span>`;
  }
}

// news after the day changes: plants that withered, plants that rotted
function dayNews(r) {
  const rotted = r.closed.reduce((s, e) => s + (e.rotted || 0), 0);
  if (r.deaths.length) toast(t('plantsWithered', { n: r.deaths.length }), { icon: ICON.warnSmall, warn: true, ms: 4200 });
  if (rotted) setTimeout(() => toast(t('plantsRotted', { n: rotted }), { icon: ICON.warnSmall, warn: true, ms: 4200 }), 600);
}

/* ================================================================ drinking */
function openDrink() {
  if (mode === 'place') exitPlace();
  let type = lastType;
  let bid = state.bottles.some((b) => b.id === state.lastBottleId) ? state.lastBottleId : state.bottles[0]?.id;
  const sheet = openSheet(`
    <div class="sheet-head"><h2>${t('chooseBottle')}</h2>
      <button class="btn ghost sm" data-act="manage">${ICON.edit}${t('manageBottles')}</button></div>
    <div class="seg type" id="typeSeg">
      <button data-v="water">${ICON.dropLine}${t('typeWater')}</button>
      <button data-v="drink">${bottleSVG('cup', null, 22)}${t('typeDrink')}</button>
    </div>
    <p class="note" id="halfNote">${t('drinkHalf')}</p>
    <button class="btn block sip-btn" id="sipBtn"></button>
    <p class="limit-note" id="limitNote" hidden></p>
    <div class="or-bottle">${t('orBottle')}</div>
    <div class="bottle-grid" id="bottleGrid"></div>
    <button class="btn primary block big" id="gulpBtn"></button>`);
  let managing = false;
  const render = () => {
    $$('#typeSeg button', sheet.el).forEach((b) => b.classList.toggle('on', b.dataset.v === type));
    $('#halfNote', sheet.el).style.visibility = type === 'drink' ? 'visible' : 'hidden';
    $('#bottleGrid', sheet.el).innerHTML = state.bottles.map((b) => `
      <button class="bottle-card ${b.id === bid ? 'on' : ''}" data-bid="${b.id}">
        ${managing ? `<span class="edit-dot" data-edit="${b.id}">${ICON.edit}</span>` : ''}
        ${bottleSVG(b.icon, null, 52)}
        <span class="bn">${esc(b.name)}</span><span class="bc">${b.capacity} ml</span>
      </button>`).join('') + `<button class="bottle-card add" data-act="add">${ICON.plus}<span class="bn">${t('addBottle')}</span></button>`;
    const b = state.bottles.find((x) => x.id === bid);
    $('#sipBtn', sheet.el).innerHTML = `${type === 'drink' ? bottleSVG('cup', null, 22) : ICON.dropLine}<span>${t(type === 'drink' ? 'sipDrinkBtn' : 'sipBtn')}</span><small>${SIP_ML} ml</small>`;
    $('#gulpBtn', sheet.el).hidden = !b;
    $('#gulpBtn', sheet.el).textContent = b ? `${t('confirmDrink')} ${b.capacity} ml` : t('confirmDrink');
    // what this drink would do to the daily cap and the hourly pace
    const pv = G.limitInfo(state, now(), b ? b.capacity : 0);
    const notes = [];
    if (pv.over) notes.push(t('previewOver', { after: pv.today, limit: pv.limit }));
    else if (pv.warn) notes.push(pv.left === 0 ? t('previewAtCap', { limit: pv.limit }) : t('previewWarn', { after: pv.today, limit: pv.limit, left: pv.left }));
    if (pv.fast) notes.push(t('previewFast', { hour: pv.hour }));
    const ln = $('#limitNote', sheet.el);
    ln.hidden = !notes.length;
    ln.innerHTML = notes.map((n) => `<span>${esc(n)}</span>`).join('');
    $('#gulpBtn', sheet.el).classList.toggle('danger', pv.over);
  };
  sheet.el.addEventListener('click', (e) => {
    const tb = e.target.closest('#typeSeg button');
    if (tb) { type = tb.dataset.v; haptic(8); render(); return; }
    const ed = e.target.closest('[data-edit]');
    if (ed) { const b = state.bottles.find((x) => x.id === ed.dataset.edit); openBottleEditor(b, () => { if (!state.bottles.some((x) => x.id === bid)) bid = state.bottles[0]?.id; if (!state.bottles.length) sheet.close(); else render(); }); return; }
    const act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'manage') { managing = !managing; render(); return; }
    if (act === 'add') { openBottleEditor(null, (nb) => { if (nb) bid = nb.id; render(); }); return; }
    const card = e.target.closest('[data-bid]');
    if (card) { bid = card.dataset.bid; haptic(8); render(); return; }
    if (e.target.closest('#sipBtn')) { sheet.close(); doDrink(SIP_ID, type); return; }
    if (e.target.closest('#gulpBtn') && bid) { sheet.close(); doDrink(bid, type); }
  });
  render();
  tutEmit('drinkOpen');
}

function doDrink(bid, type) {
  if (mode === 'place') exitPlace();
  deselect();
  switchTab('city');
  const res = G.drink(state, bid, type, now());
  if (!res) return;
  lastType = type;
  if (bid !== SIP_ID) state.lastBottleId = bid;
  tutEmit('drank');
  save();
  haptic(30);
  board.sync(R(), now());
  board.rain(Math.min(2, res.log.amount / 500) * (type === 'drink' ? 0.6 : 1));
  renderHUD();
  renderThirst();
  renderThirstIcon();
  if (res.noGrowth) toast(t('cappedNoGrow'), { icon: ICON.warnSmall, warn: true, ms: 4200 });
  else {
    toast(t('wateredAll', { n: res.watered }), { icon: type === 'drink' ? bottleSVG('cup', null, 22) : ICON.dropLine });
    if (res.capped) setTimeout(() => toast(t('cappedPart', { n: res.capped }), { icon: ICON.warnSmall, warn: true, ms: 4200 }), 200);
  }
  const revived = Object.values(res.realms).reduce((s, r) => s + r.revived.length, 0);
  if (revived) setTimeout(() => toast(t('plantsRevived', { n: revived }), { icon: ICON.leaf, ms: 3200 }), 300);
  if (res.rotted.length) {
    setTimeout(() => toast(t('floodRot', { n: res.rotted.length, limit: res.limit.limit }), { icon: ICON.warnSmall, warn: true, ms: 5000 }), 500);
    haptic(80);
  } else if (res.limit.warn) setTimeout(() => toast(t('limitWarn', { today: res.limit.today, limit: res.limit.limit, left: res.limit.left }), { icon: ICON.warnSmall, warn: true, ms: 4500 }), 500);
  if (res.limit.fast) setTimeout(() => toast(t('fastWarn', { hour: res.limit.hour }), { icon: ICON.warnSmall, warn: true, ms: 4500 }), 1100);
  setTimeout(() => {
    board.sync(R(), now());
    const cur = res.realms[realmId()] || { revealed: [], sprouts: [] };
    // mounds watered by this drink grow into their plant
    cur.revealed.forEach((p, i) => setTimeout(() => {
      board.sparkle(p.id);
      toast(t(p.shiny ? 'shinyGrew' : 'moundGrew', { name: plantName(p.species) }), { icon: plantImg(p.species, 'ti-img', p.shiny) });
    }, i * 450));
    // and new little mounds appear in the soil
    if (cur.sprouts.length) {
      setTimeout(() => {
        cur.sprouts.forEach((p) => board.sparkle(p.id));
        toast(t('newMounds', { n: cur.sprouts.length }), { icon: ICON.mound });
      }, cur.revealed.length * 450);
    }
    if (cur.land) {
      confetti(60);
      toast(t('landUnlocked', { n: cur.land.cells, size: tiles(G.landProgress(R()).size) }), { icon: ICON.grid, ms: 4200 });
      haptic(60);
      board.layout();
    } else if (cur.full) toast(t('cityFull'), { icon: ICON.grid, warn: true, ms: 3500 });
    const others = Object.entries(res.realms).filter(([id]) => id !== realmId());
    const parts = others.map(([id, r]) => {
      const bits = [];
      if (r.revealed.length) bits.push(t('otherGrew', { n: r.revealed.length }));
      if (r.sprouts.length) bits.push(t('otherMounds', { n: r.sprouts.length }));
      if (r.land) bits.push(t('otherLand'));
      return bits.length ? `${L(REALM_MAP[id].short)} ${bits.join('、')}` : '';
    }).filter(Boolean);
    if (parts.length) setTimeout(() => toast(parts.join(' · '), { icon: ICON.grid, ms: 3200 }), (cur.revealed.length + 1) * 450 + 300);
    if (res.newSpecies.length || res.newShinies.length) {
      setTimeout(() => showUnlockCards(res.newSpecies, res.newShinies), (cur.revealed.length + 1) * 450 + 2200);
    } else if (res.newRealms.length) setTimeout(maybeRealmIntro, 1600);
    if (res.reachedGoal) { confetti(); toast(t('goalReached'), { icon: ICON.star, ms: 3500 }); }
  }, 900);
}

function openBottleEditor(bottle, after) {
  const editing = !!bottle;
  let form = bottle ? { ...bottle } : { name: L(BOTTLE_PRESETS[0].name), capacity: 500, icon: 'flask', preset: 'small' };
  const sheet = openSheet(`
    <div class="sheet-head"><h2>${editing ? t('editBottle') : t('addBottle')}</h2>
      <button class="icon-btn" data-close aria-label="${t('close')}">${ICON.close}</button></div>
    <div class="stack">
      ${editing ? '' : `<div class="field"><label>${t('presets')}</label><div class="preset-row" id="presetRow">
        ${BOTTLE_PRESETS.map((p) => `<button class="preset" data-preset="${p.key}">${bottleSVG(p.icon, null, 46)}<span>${esc(L(p.name))}</span><small>${p.capacity} ml</small></button>`).join('')}
      </div></div>`}
      <div class="field"><label for="bName">${t('bottleName')}</label><input class="input" id="bName" maxlength="20" /></div>
      <div class="field"><label for="bCap">${t('bottleCapacity')}</label><input class="input" id="bCap" type="number" inputmode="numeric" min="50" max="5000" step="10" /></div>
      <div class="field"><label>${t('bottleIcon')}</label><div class="icon-row" id="iconRow"></div></div>
      <div class="row">
        ${editing ? `<button class="btn ghost sm danger" data-a="del">${ICON.trash}${t('delete')}</button>` : ''}
        <span style="flex:1"></span>
        <button class="btn ghost sm" data-close>${t('cancel')}</button>
        <button class="btn primary sm" data-a="save">${t('save')}</button>
      </div>
    </div>`);
  const el = sheet.el;
  if (!editing) tutEmit('bottleEditor');
  const render = () => {
    $('#bName', el).value = form.name;
    $('#bCap', el).value = form.capacity;
    $$('#presetRow .preset', el).forEach((b) => b.classList.toggle('on', b.dataset.preset === form.preset));
    $('#iconRow', el).innerHTML = BOTTLE_ICONS.map((i) => `<button class="icon-opt ${i === form.icon ? 'on' : ''}" data-icon="${i}">${bottleSVG(i, null, 38)}</button>`).join('');
  };
  const readInputs = () => { form.name = $('#bName', el).value; form.capacity = Number($('#bCap', el).value) || form.capacity; };
  el.addEventListener('click', async (e) => {
    const pr = e.target.closest('[data-preset]');
    if (pr) { const p = BOTTLE_PRESETS.find((x) => x.key === pr.dataset.preset); form = { name: L(p.name), capacity: p.capacity, icon: p.icon, preset: p.key }; render(); return; }
    const ic = e.target.closest('[data-icon]');
    if (ic) { readInputs(); form.icon = ic.dataset.icon; form.preset = null; render(); return; }
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'save') {
      readInputs();
      if (!form.name.trim()) { $('#bName', el).focus(); return; }
      const b = editing ? G.updateBottle(state, bottle.id, form) : G.addBottle(state, form);
      save();
      sheet.close();
      after && after(b);
      if (!editing) tutEmit('bottleSaved');
    }
    if (a === 'del') {
      if (await confirmBox(t('deleteBottleQ'), { danger: true, okText: t('delete') })) {
        G.deleteBottle(state, bottle.id); save(); sheet.close(); after && after(null);
      }
    }
  });
  render();
}

/* ================================================================ board interaction */
function onTap(pick) {
  if (mode === 'place') { placeTap(pick); return; }
  if (pick.kind === 'character' || pick.kind === 'house') { deselect(); gardenerTalk(); return; }
  if (pick.kind === 'plant') {
    const hum = R().plants.find((p) => p.id === pick.id && p.rotten);
    if (hum) { clearHumus(hum); return; }
    haptic(8); selectPlant(pick.id); return;
  }
  const hadSelection = !!selected;
  deselect();
  if (pick.locked) {
    const lp = G.landProgress(R());
    if (!lp.done) toast(t('landLocked', { n: Math.ceil(lp.remaining) }), { icon: ICON.lock });
  } else if (pick.cell && !hadSelection) {
    inspectTile(pick.cell);
  }
}

function inspectTile({ x, z }) {
  const r = R();
  const ts = now();
  const info = G.cellInfo(r, x, z);
  const habitat = info.terrain === 'W' ? 'water' : info.terrain === 'S'
    ? (info.moist ? 'oasis' : 'sand') : (info.moist ? 'shore' : 'grass');
  const tier = G.hydrationTier(r, ts);
  const list = G.plantsAtTile(r, x, z, ts);
  const sheet = openSheet(`
    <div class="sheet-head"><h2>${esc(habText(habitat))}</h2><button class="icon-btn" data-close aria-label="${t('close')}">${ICON.close}</button></div>
    <p>${tierImg(tier)} ${esc(L(TIERS[tier].name))} · ${t(list.length ? 'tilePossible' : 'tileNone')}</p>
    <div class="dex-grid">${list.map((sp) => dexItem(sp, false)).join('')}</div>
    <p class="tile-tip">${esc(t('tileHint'))}</p>`);
  sheet.el.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-dexid]');
    if (btn) openDexDetail(btn.dataset.dexid, false);
  });
}

// the gardener says one of its lines (never the same one twice in a row)
let lastLine = -1;
function gardenerTalk() {
  const c = characterOf(realmId());
  if (!c) return;
  let i = Math.floor(Math.random() * c.lines.length);
  if (i === lastLine) i = (i + 1) % c.lines.length;
  lastLine = i;
  haptic(10);
  board.say(L(c.lines[i]));
}

// harvest: the plant turns into coins (shiny plants give five times as many, after a check)
async function harvest(p) {
  const n = G.harvestValue(p);
  if (!n) return;
  if (p.shiny) {
    const ok = await confirmBox(t('harvestShinyQ', { name: plantName(p.species), n }), { okText: t('harvestFor', { n }) });
    if (!ok) return;
  }
  const { x, z } = p;
  const big = PLANT_MAP[p.species].size === 2;
  const r = G.harvestPlant(R(), p.id);
  if (!r) return;
  save();
  deselect();
  haptic(20);
  board.puff(x + (big ? 0.5 : 0), z + (big ? 0.5 : 0));
  board.floatText(x, z, `+${n}`);
  board.sync(R(), now());
  renderHUD();
  toast(t('harvested', { name: plantName(p.species), n }), { icon: ICON.coin, ms: 2600 });
  if (p.shiny) confetti(40);
}

// a sprout or seedling can't be harvested yet: its button only removes it (shiny ones ask first)
async function removeYoung(p) {
  if (p.shiny && !(await confirmBox(t('removeShinyQ', { name: plantName(p.species) }), { danger: true, okText: t('remove') }))) return;
  const big = PLANT_MAP[p.species].size === 2;
  board.puff(p.x + (big ? 0.5 : 0), p.z + (big ? 0.5 : 0));
  G.removePlant(R(), p.id);
  save();
  deselect();
  haptic(15);
  board.sync(R(), now());
  renderAll();
  toast(t('youngRemoved', { name: plantName(p.species) }), { icon: ICON.trash, ms: 2000 });
}

// humus is cleared with one tap
function clearHumus(p) {
  board.puff(p.x, p.z);
  G.removePlant(R(), p.id);
  save();
  haptic(15);
  board.sync(R(), now());
  renderThirst();
  toast(t('humusCleared'), { icon: ICON.trash, ms: 1800 });
}

function selectPlant(id) {
  selected = id;
  board.select(id);
  renderInfo();
}
function deselect() {
  selected = null;
  board?.select(null);
  $('#infoCard').hidden = true;
  $('#drinkBtn').hidden = mode === 'place';
}

function renderInfo() {
  const card = $('#infoCard');
  const p = selected && R().plants.find((x) => x.id === selected);
  if (!p || p.rotten) { deselect(); return; }
  if (p.mound) { renderMoundInfo(card, p); return; }
  const sp = PLANT_MAP[p.species];
  const st = G.plantStatus(R(), p, now());
  const lines = [];
  if (p.dead) lines.push(`<span class="pill red">${t('witheredInfo')}</span>`);
  else if (st.daysDry === 0) lines.push(`<span class="pill">${t('wateredToday')}</span>`);
  else lines.push(`<span class="pill ${st.warn ? 'red' : ''}">${t('daysDry', { n: st.daysDry })}</span>`);
  if (!p.dead && st.urgent) lines.push(`<span class="pill red">${t('dieToday')}</span>`);
  else if (!p.dead && st.warn) lines.push(`<span class="pill red">${t('dieWarn', { n: st.daysLeft + 1 })}</span>`);
  if (!p.dead && !G.canHarvest(p)) lines.push(`<span class="pill">${t('harvestLater')}</span>`);
  if (!p.dead) {
    lines.push(`<span class="pill">${t('leaves')} ${p.leaves}</span>`);
    lines.push(`<span class="pill">${t('perfectDays')} ${p.perfectDays}</span>`);
  }
  lines.push(`<span class="pill">${sp.size}×${sp.size}</span>`);
  card.innerHTML = `
    <div class="info-head"><div class="info-pic">${plantImg(p.species, '', p.shiny)}</div>
      <div><div class="info-title">${esc(plantName(p.species))} ${p.shiny ? shinyBadge() : ''}</div>
      <div class="info-sub">${t('stage_' + st.stage)} · ${esc(sp.habitat.map((h) => habText(h)).join(' / '))}</div></div>
      <button class="icon-btn info-close" data-i="close" aria-label="${t('close')}">${ICON.close}</button></div>
    <div class="info-lines">${lines.join('')}</div>
    <div class="info-actions">
      ${p.dead ? '' : G.canHarvest(p)
        ? `<button class="btn sm primary harvest-btn" data-i="harvest">${ICON.harvest}${t('harvestFor', { n: G.harvestValue(p) })}</button>`
        : `<button class="btn sm harvest-btn" data-i="removeYoung">${ICON.trash}${t('remove')}</button>`}
      <button class="btn sm" data-i="card">${ICON.book}${t('dexTab')}</button>
      ${p.dead ? `<button class="btn sm danger" data-i="remove">${ICON.trash}${t('remove')}</button>` : `
        <button class="btn sm" data-i="move" aria-label="${t('move')}">${ICON.move}${t('move')}</button>`}
    </div>`;
  if (card.hidden) { card.hidden = false; card.classList.remove('animate__fadeInUp'); void card.offsetWidth; card.classList.add('animate__animated', 'animate__fadeInUp', 'animate__faster'); }
  $('#drinkBtn').hidden = true;
}

// a little mound: we don't know yet what will grow
function renderMoundInfo(card, p) {
  const st = G.plantStatus(R(), p, now());
  card.innerHTML = `
    <div class="info-head"><div class="info-pic">${ICON.mound}</div>
      <div><div class="info-title">${t('moundName')}</div>
      <div class="info-sub">${p.dead ? t('witheredInfo') : t('moundSub')}</div></div>
      <button class="icon-btn info-close" data-i="close" aria-label="${t('close')}">${ICON.close}</button></div>
    <div class="info-lines">${p.dead ? '' : st.warn ? `<span class="pill red">${t('daysDry', { n: st.daysDry })}</span>` : `<span class="pill">${t('stage_mound')}</span>`}</div>
    <div class="info-actions">
      ${p.dead ? '' : `<button class="btn sm" data-i="move">${ICON.move}${t('move')}</button>`}
      <button class="btn ghost sm${p.dead ? ' danger' : ''}" data-i="remove">${ICON.trash}${t('remove')}</button>
    </div>`;
  if (card.hidden) { card.hidden = false; card.classList.remove('animate__fadeInUp'); void card.offsetWidth; card.classList.add('animate__animated', 'animate__fadeInUp', 'animate__faster'); }
  $('#drinkBtn').hidden = true;
}

async function onInfoClick(e) {
  const a = e.target.closest('[data-i]')?.dataset.i;
  if (!a || !selected) return;
  const id = selected;
  if (a === 'close') { deselect(); return; }
  const p = R().plants.find((x) => x.id === id);
  if (!p) { deselect(); return; }
  if (a === 'card') openDexDetail(p.species, p.shiny);
  if (a === 'harvest') harvest(p);
  if (a === 'removeYoung') removeYoung(p);
  if (a === 'move') startPlacing(id);
  if (a === 'remove') {
    const message = p.mound ? t('removeMoundQ') : p.shiny ? t('removeShinyQ', { name: plantName(p.species) }) : p.dead ? t('removeDeadQ') : t('removePlantQ');
    if (await confirmBox(message, { danger: true, okText: t('remove') })) {
      G.removePlant(R(), id); save(); deselect(); renderAll();
    }
  }
}

/* ---------------------------------------------------------------- moving plants */
function startPlacing(id) {
  closeAll();
  deselect();
  if (activeTab !== 'city') switchTab('city');
  mode = 'place';
  const plant = R().plants.find((p) => p.id === id);
  placing = { id, size: PLANT_MAP[plant.species].size, spot: null, valid: false };
  const spots = G.validPlantSpots(R(), plant.species, id);
  board.showSpots(spots, placing.size);
  $('#drinkBtn').hidden = true;
  renderPlaceBar();
  if (!spots.length) toast(t('notPlaceable'), { icon: ICON.x, warn: true });
}

function placeTap(pick) {
  if (!pick.cell) return;
  const size = placing.size;
  let { x, z } = pick.cell;
  if (size === 2 && !pick.mark && pick.point) { x = Math.round(pick.point.x + GRID / 2 - 1); z = Math.round(pick.point.z + GRID / 2 - 1); }
  x = Math.max(0, Math.min(GRID - size, x)); z = Math.max(0, Math.min(GRID - size, z));
  const spot = { x, z };
  const same = placing.spot && placing.spot.x === x && placing.spot.z === z;
  if (same && placing.valid) { confirmPlace(); return; }
  const plant = R().plants.find((p) => p.id === placing.id);
  placing.spot = spot;
  placing.valid = G.canPlacePlant(R(), plant.species, spot, placing.id);
  haptic(placing.valid ? 8 : 25);
  board.setGhost({ type: 'plant', plant }, spot, placing.valid);
  renderPlaceBar();
}

function invalidReason(spot) {
  const info = G.cellInfo(R(), spot.x, spot.z);
  if (!info.unlocked) return t('reasonLocked');
  if (info.plant && info.plant.id !== placing.id) return t('reasonOccupied');
  return t('reasonHabitat');
}

function renderPlaceBar() {
  const bar = $('#placeBar');
  if (!placing) { bar.hidden = true; return; }
  let hint = t('placing');
  if (placing.spot && !placing.valid) hint = `<span class="warn-text">${esc(t('invalidSpot', { reason: invalidReason(placing.spot) }))}</span>`;
  bar.innerHTML = `
    <div class="hint">${hint}</div>
    <button class="btn ghost round" data-p="cancel" aria-label="${t('cancel')}">${ICON.close}</button>
    <button class="btn primary round" data-p="ok" aria-label="${t('place')}" ${placing.valid ? '' : 'disabled'}>${ICON.check}</button>`;
  if (bar.hidden) { bar.hidden = false; bar.classList.add('animate__animated', 'animate__fadeInUp', 'animate__faster'); }
}

function onPlaceBarClick(e) {
  const a = e.target.closest('[data-p]')?.dataset.p;
  if (a === 'cancel') exitPlace();
  if (a === 'ok' && placing?.valid) confirmPlace();
}

function confirmPlace() {
  const ok = G.movePlant(R(), placing.id, placing.spot);
  const id = placing.id;
  save();
  exitPlace();
  renderAll();
  if (ok) { board.sparkle(id); haptic(20); }
}

function exitPlace() {
  mode = 'view';
  placing = null;
  board.clearOverlay();
  $('#placeBar').hidden = true;
  $('#drinkBtn').hidden = false;
}

/* ================================================================ diary */
function yesterdayEntry() { return state.diary[G.addDays(today(), -1)] || null; }
function hasUnseenReview() { return !!yesterdayEntry() && state.seenReview !== today(); }
function markReviewSeen() {
  if (state.seenReview !== today()) { state.seenReview = today(); save(); }
  $('#diaryDot').hidden = true;
}

function starsHTML(n) { return `<span class="stars">${'★'.repeat(n)}<span class="off">${'☆'.repeat(5 - n)}</span></span>`; }
function entryTexts(e) {
  return { msgs: e.msgs.map((k) => t(k)), tips: e.tips.map((k) => t(k, { n: e.streak || 0 })) };
}

function coverHTML() {
  const y = yesterdayEntry();
  const tk = today();
  if (!y) {
    return `<div class="card cover">
      <div class="cover-top"><span class="cover-label">${t('diaryTitle')}</span><span class="cover-date">${fmtDay(tk)}</span></div>
      <p class="cover-text">${t('noYesterday')}</p>
      <div class="cover-tips"><div class="cover-tip">${t('todayGoalLine', { g: state.goal })}</div></div>
    </div>`;
  }
  const tx = entryTexts(y);
  return `<div class="card cover">
    <div class="cover-top"><span class="cover-label">${t('yesterdayReview')}</span><span class="cover-date">${fmtDay(y.day)}</span></div>
    <div class="cover-body">
      <div class="score-ring" style="--p:${y.score}"><div><b>${y.score}</b><small>${t('scoreLabel')}</small></div></div>
      <div class="cover-text">${starsHTML(y.stars)}<div class="cover-msg">${esc(tx.msgs.join(' '))}</div></div>
    </div>
    <div class="cover-stats">
      <span>${Math.round(y.eff)} / ${y.goal} ml</span>
      <span>${t('times', { n: y.count })}</span>
      ${y.drink ? `<span>${t('beverage')} ${y.drink} ml</span>` : ''}
      ${y.died ? `<span>${t('witheredN', { n: y.died })}</span>` : ''}
      ${y.rotted ? `<span>${t('rottedN', { n: y.rotted })}</span>` : ''}
    </div>
    <div class="cover-tips">
      ${tx.tips.map((s) => `<div class="cover-tip">${esc(s)}</div>`).join('')}
      <div class="cover-tip">${t('todayGoalLine', { g: state.goal })}</div>
    </div>
  </div>`;
}

function logItemHTML(l, deletable) {
  return `<div class="log-item">
    <span class="lt">${fmtTime(l.ts)}</span>
    ${bottleSVG(l.icon || 'flask', null, 32)}
    <span class="lm"><b>${l.amount} ml</b><small>${esc(l.sip ? t('sipName') : l.bottleName || '')} <span class="tag ${l.type}">${l.type === 'drink' ? t('beverage') : t('water')}</span></small></span>
    ${deletable ? `<button class="del" data-del="${l.id}" aria-label="${t('delete')}">${ICON.trash}</button>` : ''}
  </div>`;
}

function calendarHTML() {
  const tk = today();
  if (!calMonth) { const [y, m] = tk.split('-').map(Number); calMonth = { y, m }; }
  const { y, m } = calMonth;
  const first = new Date(y, m - 1, 1).getDay();
  const days = new Date(y, m, 0).getDate();
  let cells = t('weekdays').map((d) => `<div class="cal-wd">${d}</div>`).join('');
  for (let i = 0; i < first; i++) cells += '<div></div>';
  for (let d = 1; d <= days; d++) {
    const key = `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
    const e = state.diary[key];
    let cls = 'cal-day'; let inner = `${d}`;
    if (e) { cls += ` has s${e.stars}`; inner = `${d}<span class="cs">${e.stars ? '★'.repeat(Math.min(e.stars, 3)) : '·'}</span>`; }
    if (key === tk) {
      const st = G.dayStats(state, tk);
      cls += ' today has';
      inner = `${d}<span class="cs">${st.count ? Math.round(st.ratio * 100) + '%' : '·'}</span>`;
    }
    cells += `<button class="${cls}" ${e || key === tk ? `data-day="${key}"` : 'disabled'}>${inner}</button>`;
  }
  return `<div class="card">
    <div class="cal-head"><button class="icon-btn" data-cal="-1" aria-label="prev">${ICON.chevL}</button>
      <b>${t('monthFmt', { y, m })}</b>
      <button class="icon-btn" data-cal="1" aria-label="next">${ICON.chevR}</button></div>
    <div class="cal-grid">${cells}</div>
  </div>`;
}

function dexItem(sp, shiny) {
  const known = !!state.discovered.plants[sp.id];
  const rare = !!state.discovered.shiny[sp.id];
  const unlocked = shiny ? rare : known;
  const label = known ? L(sp.name) : t('unknown');
  return `<button class="dex-item${unlocked ? '' : ' locked'}" data-dexid="${sp.id}"
      aria-label="${esc(label)}${rare ? ' · ' + t('shiny') : !unlocked ? ' · ' + t('notDiscovered') : ''}">
      ${rare ? `<span class="dex-star">${ICON.shine}</span>` : ''}
      ${plantImg(sp.id, '', shiny && rare)}<span class="dn">${esc(label)}</span>
    </button>`;
}

function dexHTML() {
  dexRealm ||= realmId();
  const open = G.unlockedRealms(state);
  const list = PLANTS.filter((x) => (x.realm || 'town') === dexRealm);
  const got = list.filter((x) => state.discovered.plants[x.id]).length;
  const shinyCount = list.filter((x) => state.discovered.shiny[x.id]).length;
  return `
    <div class="seg realm-seg">
      ${REALMS.map((r) => `<button data-dexrealm="${r.id}" class="${dexRealm === r.id ? 'on' : ''}">${open.includes(r.id) ? realmImg(r.id) : ICON.lock}${esc(L(r.short))}</button>`).join('')}
    </div>
    <div class="card dex-card">
      <div class="dex-tabs">
        <button data-book="all" aria-pressed="${!dexShiny}">${t('allSpecies')} <b>${got}/${list.length}</b></button>
        <button data-book="shiny" aria-pressed="${dexShiny}">${ICON.shine}${t('shiny')} <b>${shinyCount}/${list.length}</b></button>
      </div>
      <div class="dex-progress${dexShiny ? ' shiny' : ''}"><i style="width:${((dexShiny ? shinyCount : got) / list.length) * 100}%"></i></div>
      <p class="dex-note">${esc(dexShiny ? shinyHint() : t('dexHint'))}</p>
      <div class="dex-grid">${list.map((sp) => dexItem(sp, dexShiny)).join('')}</div>
    </div>`;
}

function renderDiary() {
  const st = G.dayStats(state, today());
  const logs = [...st.logs].reverse();
  $('#view-diary').innerHTML = `
    <div class="page">
      <div class="seg" id="diarySeg">
        <button data-pane="diary" class="${diaryPane === 'diary' ? 'on' : ''}">${ICON.book}${t('diaryTab')}</button>
        <button data-pane="dex" class="${diaryPane === 'dex' ? 'on' : ''}">${ICON.leaf}${t('dexTab')}</button>
      </div>
      ${diaryPane === 'diary' ? `
        ${coverHTML()}
        <div class="card">
          <h3>${t('todayRecord')}</h3>
          <div class="row wrap">
            <span class="pill">${t('total')} ${st.water + st.drink} ml</span>
            <span class="pill">${t('water')} ${st.water} ml</span>
            <span class="pill">${t('beverage')} ${st.drink} ml</span>
          </div>
          <div class="log-list">${logs.length ? logs.map((l) => logItemHTML(l, true)).join('') : `<div class="empty">${t('noRecordToday')}</div>`}</div>
        </div>
        ${calendarHTML()}` : dexHTML()}
    </div>`;
}

async function onDiaryClick(e) {
  const pane = e.target.closest('[data-pane]');
  if (pane) { diaryPane = pane.dataset.pane; renderDiary(); return; }
  const dr = e.target.closest('[data-dexrealm]');
  if (dr) { dexRealm = dr.dataset.dexrealm; renderDiary(); return; }
  const book = e.target.closest('[data-book]');
  if (book) { dexShiny = book.dataset.book === 'shiny'; renderDiary(); return; }
  const cal = e.target.closest('[data-cal]');
  if (cal) {
    let { y, m } = calMonth; m += Number(cal.dataset.cal);
    if (m < 1) { m = 12; y -= 1; } if (m > 12) { m = 1; y += 1; }
    calMonth = { y, m }; renderDiary(); return;
  }
  const del = e.target.closest('[data-del]');
  if (del) {
    if (await confirmBox(t('deleteLogQ'), { danger: true, okText: t('delete') })) {
      G.deleteLog(state, del.dataset.del, now()); save(); renderAll();
    }
    return;
  }
  const day = e.target.closest('[data-day]');
  if (day) { openDayDetail(day.dataset.day); return; }
  const di = e.target.closest('[data-dexid]');
  if (di) openDexDetail(di.dataset.dexid, dexShiny);
}

function openDayDetail(day) {
  const e = state.diary[day];
  const st = G.dayStats(state, day);
  const tx = e ? entryTexts(e) : null;
  openModal(`
    <h2>${t('dayDetail', { d: fmtDay(day) })}</h2>
    ${e ? `<div class="row" style="margin-bottom:10px"><div class="score-ring small" style="--p:${e.score}"><div><b>${e.score}</b><small>${t('scoreLabel')}</small></div></div>
      <div><div>${starsHTML(e.stars)}</div><div class="cover-msg">${esc(tx.msgs.join(' '))}</div></div></div>
      ${tx.tips.map((s) => `<p class="tip-line">${esc(s)}</p>`).join('')}` : ''}
    <div class="row wrap"><span class="pill">${Math.round(st.eff)} / ${e?.goal ?? state.goal} ml</span><span class="pill">${t('times', { n: st.count })}</span></div>
    <div class="log-list">${st.logs.length ? st.logs.map((l) => logItemHTML(l, false)).join('') : `<div class="empty">${t('noRecordToday')}</div>`}</div>
    <div class="row end" style="margin-top:14px"><button class="btn sm" data-close>${t('close')}</button></div>`);
}

/* ---------------------------------------------------------------- plant cards (flip to read) */
// Front: the plant. Back: its introduction. Tap to turn over (after uiverse.io Praashoo7/black-lizard-62).
function plantCardHTML(id, kicker, shiny) {
  const x = PLANT_MAP[id];
  const disc = (shiny ? state.discovered.shiny : state.discovered.plants)[id];
  const realm = x.realm || 'town';
  const rows = [
    [t('habitat'), x.habitat.map((h) => habText(h, realm)).join('、')],
    [t('tiersLabel'), x.tiers.map((k) => L(TIERS[k].name)).join(' / ')],
    [t('size'), `${x.size}×${x.size}`],
  ];
  const feats = [x.bloom ? t('canBloom') : '', x.fruit ? t('canFruit') : ''].filter(Boolean).join(' / ');
  if (feats) rows.push([t('growth'), feats]);
  if (disc) {
    const live = G.allPlants(state).filter((p) => p.species === id && !p.dead && !p.mound && !p.stored && (!shiny || p.shiny));
    rows.push([t('inCityLabel'), t(shiny ? 'shinyInCity' : 'inCity', { n: live.length })]);
    rows.push([t('dateLabel'), fmtDay(disc)]);
  }
  const name = state.discovered.plants[id] ? L(x.name) : t('unknown');
  const rare = shiny && !!disc;
  return `
    <button class="flip-card${disc ? '' : ' locked'}${rare ? ' shiny' : ''}" type="button" aria-label="${esc(name)} · ${esc(kicker)} · ${esc(t('tapToFlip'))}">
      <span class="flip-card-inner">
        <span class="flip-card-front">
          <span class="fc-kicker">${rare ? ICON.shine : ''}${esc(kicker)}</span>
          <span class="fc-pic">${plantImg(id, '', rare)}</span>
          <span class="fc-name">${esc(name)}</span>
          <span class="fc-realm">${esc(L(REALM_MAP[realm].name))}${!disc ? ' · ' + t('notDiscovered') : ''}</span>
          <span class="fc-hint">${ICON.flip}${esc(t('tapToFlip'))}</span>
        </span>
        <span class="flip-card-back">
          <span class="fc-kicker">${esc(name)}</span>
          <span class="fc-desc">${esc(disc ? L(x.desc) : shiny ? shinyHint() : t('lockedCardDesc'))}</span>
          <span class="fc-rows">${rows.map(([k, v]) => `<span><b>${esc(k)}</b><i>${esc(v)}</i></span>`).join('')}</span>
          <span class="fc-hint">${ICON.flip}${esc(t('tapToFlipBack'))}</span>
        </span>
      </span>
    </button>`;
}
function bindFlip(root) {
  root.addEventListener('click', (e) => {
    const c = e.target.closest('.flip-card');
    if (c) { c.classList.toggle('flipped'); haptic(8); }
  });
}

// "You unlocked a new plant!" — one card at a time
function showUnlockCards(ids, shinies) {
  // A first sighting that is also shiny gets a single special card.
  const queue = [...new Set([...shinies, ...ids])];
  const next = () => {
    const id = queue.shift();
    if (!id) { maybeRealmIntro(); return; }
    const shiny = shinies.includes(id);
    if (shiny) haptic(40);
    const m = openModal(`
      <div class="unlock">
        <h2>${t(shiny ? 'shinyTitle' : 'unlockTitle')}</h2>
        <p class="note">${t(shiny ? 'shinyUnlock' : 'unlockSub')}</p>
        <div class="card-stage animate__animated animate__zoomIn">${plantCardHTML(id, t(shiny ? 'shiny' : 'newPlant'), shiny)}</div>
        <button class="btn primary block" data-close>${queue.length ? t('nextCard', { n: queue.length }) : t('ok')}</button>
      </div>`, { onClose: () => setTimeout(next, 250) });
    m.el.classList.add('card-modal');
    bindFlip(m.el);
  };
  next();
}

function openDexDetail(id, shiny = false) {
  const card = () => plantCardHTML(id, t(shiny ? 'shinyDex' : 'plantDex'), shiny);
  const m = openModal(`
    <div class="unlock">
      ${state.discovered.shiny[id] ? `<div class="seg card-variants">
        <button data-variant="base" aria-pressed="${!shiny}">${t('baseColor')}</button>
        <button data-variant="shiny" aria-pressed="${shiny}">${ICON.shine}${t('shiny')}</button>
      </div>` : ''}
      <div class="card-stage">${card()}</div>
      <button class="btn block" data-close>${t('close')}</button>
    </div>`);
  m.el.classList.add('card-modal');
  bindFlip(m.el);
  m.el.addEventListener('click', (e) => {
    const variant = e.target.closest('[data-variant]');
    if (!variant) return;
    shiny = variant.dataset.variant === 'shiny';
    $$('[data-variant]', m.el).forEach((b) => b.setAttribute('aria-pressed', String(b === variant)));
    $('.card-stage', m.el).innerHTML = card();
  });
}

function maybeMorningReview() {
  if (!hasUnseenReview()) { $('#diaryDot').hidden = true; return false; }
  $('#diaryDot').hidden = false;
  const m = openModal(`
    <h2 style="text-align:center">${t('morningTitle')}</h2>
    ${coverHTML()}
    <div class="row" style="margin-top:14px"><button class="btn ghost block" data-a="diary">${t('diaryTab')}</button><button class="btn block" data-close>${t('ok')}</button></div>`,
  { onClose: () => { markReviewSeen(); setTimeout(maybeRealmIntro, 300); } });
  m.el.addEventListener('click', (e) => { if (e.target.closest('[data-a="diary"]')) { m.close(); switchTab('diary'); } });
  return true;
}

/* ================================================================ shop: house decorations */
function renderShop() {
  const open = G.unlockedRealms(state);
  if (!open.includes(shopRealm)) shopRealm = realmId();
  const r = G.realmView(state, shopRealm);
  const c = characterOf(shopRealm);
  const d = G.decorOf(r);
  $('#view-shop').innerHTML = `
    <div class="page">
      ${open.length > 1 ? `<div class="seg realm-seg">
        ${REALMS.map((x) => `<button data-shoprealm="${x.id}" class="${shopRealm === x.id ? 'on' : ''}" ${open.includes(x.id) ? '' : 'disabled'}>${open.includes(x.id) ? realmImg(x.id) : ICON.lock}${esc(L(x.short))}</button>`).join('')}
      </div>` : ''}
      <div class="card shop-head">
        ${charPic(shopRealm, 'shop-char')}
        <div class="shop-head-text">
          <h3>${ICON.house}${esc(t('shopHouse', { name: L(c.name) }))}</h3>
          <p>${esc(t('shopIntro'))}</p>
          <span class="pill coin-pill">${ICON.coin}${esc(t('coinsNow', { n: Math.floor(state.coins * 10) / 10 }))}</span>
        </div>
      </div>
      <div class="decor-list">
        ${DECOR.map((x) => {
          const owned = d.owned.includes(x.id); const on = owned && !d.off.includes(x.id);
          const afford = state.coins >= x.price;
          return `<div class="card decor-item${owned ? ' owned' : ''}">
            <span class="decor-pic">${DECOR_ICON[x.id]}</span>
            <span class="decor-text"><b>${esc(L(x.name))}</b><small>${esc(L(x.desc))}</small></span>
            ${owned
              ? `<button class="btn sm ${on ? '' : 'primary'}" data-decor-toggle="${x.id}">${on ? t('decorHide') : t('decorShow')}</button>`
              : `<button class="btn sm primary${afford ? '' : ' poor'}" data-decor-buy="${x.id}">${ICON.coin}${x.price}</button>`}
          </div>`;
        }).join('')}
      </div>
      <p class="note">${esc(t('harvestNote'))}</p>
      <p class="note">${esc(t('houseTap', { name: L(c.name) }))}</p>
    </div>`;
}

function onShopClick(e) {
  const rb = e.target.closest('[data-shoprealm]');
  if (rb) { shopRealm = rb.dataset.shoprealm; renderShop(); return; }
  const r = G.realmView(state, shopRealm || realmId());
  const buy = e.target.closest('[data-decor-buy]');
  if (buy) {
    const def = DECOR_MAP[buy.dataset.decorBuy];
    if (!G.buyDecor(r, def.id)) { toast(t('notEnough'), { icon: ICON.coin, warn: true }); haptic(25); return; }
    save(); haptic(30); confetti(36);
    toast(t('decorBought', { name: L(def.name), who: L(characterOf(shopRealm).name) }), { icon: ICON.house, ms: 3000 });
    renderShop(); renderHUD();
    board.sync(R(), now());
    return;
  }
  const tg = e.target.closest('[data-decor-toggle]');
  if (tg) { G.toggleDecor(r, tg.dataset.decorToggle); save(); haptic(10); renderShop(); board.sync(R(), now()); }
}

/* ================================================================ settings */
function openSettings() {
  const m = openSheet(`
    <div class="sheet-head"><h2>${t('settings')}</h2><button class="icon-btn" data-close aria-label="${t('close')}">${ICON.close}</button></div>
    <div class="stack">
      <div class="field"><label>${t('language')}</label>
        <div class="seg"><button data-lang="zh" class="${getLang() === 'zh' ? 'on' : ''}">繁體中文</button><button data-lang="en" class="${getLang() === 'en' ? 'on' : ''}">English</button></div></div>
      <label class="motion-setting">${t('plantMotion')}<input type="checkbox" id="plantMotion" ${state.plantMotion === false ? '' : 'checked'} /></label>
      <div class="field"><label>${t('dailyGoal')}：<b id="goalVal">${state.goal}</b> ml</label>
        <input type="range" id="goalRange" min="1000" max="4000" step="100" value="${state.goal}" /></div>
      <div class="field"><label>${t('remindLabel')}</label>
        <div class="seg" id="remindSeg">${G.REMIND_OPTIONS.map((h) => `<button data-remind="${h}" class="${(state.remindHours ?? 3) === h ? 'on' : ''}">${h ? t('remindHours', { n: h }) : t('remindOff')}</button>`).join('')}</div>
        <p class="note" style="text-align:left;margin:2px 2px 0">${t('remindNote')}</p></div>
      <div class="field"><label>${t('weightCalc')}</label>
        <div class="row"><input class="input" id="weightIn" type="number" inputmode="decimal" placeholder="${t('weight')}" style="flex:1" />
        <button class="btn sm" data-a="weight">${t('apply')}</button></div></div>
      <div class="card flat"><h3>${t('rules')}</h3><p>${esc(shinyHint())}</p><p style="margin:0;font-size:14px">${t('about')}</p></div>
      <button class="btn ghost" data-a="bottles">${ICON.edit}${t('manageBottles')}</button>
      <button class="btn ghost" data-a="tutorial">${ICON.chat}${t('tutAgain')}</button>
      ${DEBUG ? `<button class="btn ghost" data-a="skip">${t('debugSkip')}</button>` : ''}
      <button class="btn ghost danger" data-a="reset">${ICON.trash}${t('resetData')}</button>
    </div>`);
  const el = m.el;
  $('#plantMotion', el).addEventListener('change', (e) => {
    state.plantMotion = e.target.checked; save();
  });
  $('#goalRange', el).addEventListener('input', (e) => { $('#goalVal', el).textContent = e.target.value; });
  $('#goalRange', el).addEventListener('change', (e) => { state.goal = Number(e.target.value); save(); renderAll(); });
  el.addEventListener('click', async (e) => {
    const lb = e.target.closest('[data-lang]');
    if (lb) { changeLang(lb.dataset.lang); m.close(); setTimeout(openSettings, 230); return; }
    const rb = e.target.closest('[data-remind]');
    if (rb) {
      state.remindHours = Number(rb.dataset.remind); save();
      $$('#remindSeg button', el).forEach((b) => b.classList.toggle('on', b === rb));
      renderThirstIcon();
      return;
    }
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'weight') {
      const w = Number($('#weightIn', el).value);
      if (w > 20 && w < 250) {
        state.goal = Math.max(1000, Math.min(4000, Math.round((w * 30) / 100) * 100));
        save(); renderAll();
        $('#goalRange', el).value = state.goal; $('#goalVal', el).textContent = state.goal;
      }
    }
    if (a === 'bottles') { m.close(); setTimeout(openDrink, 230); }
    if (a === 'tutorial') { m.close(); setTimeout(startTutorial, 300); }
    if (a === 'skip') {
      offset += 86400000;
      try { localStorage.setItem(OFFSET_KEY, String(offset)); } catch { /* ignore */ }
      m.close(); checkDay();
    }
    if (a === 'reset') {
      if (await confirmBox(t('resetQ'), { danger: true, okText: t('resetData') })) {
        m.close();
        showLoader('loading');
        try { localStorage.removeItem(KEY); localStorage.removeItem(OFFSET_KEY); } catch { /* ignore */ }
        offset = 0;
        if (mode === 'place') exitPlace();
        deselect();
        dexRealm = null; dexShiny = false; diaryPane = 'diary'; calMonth = null; shopRealm = null;
        state = G.createInitialState(now(), getLang());
        switchTab('city');
        save();
        renderAll();
        board.enter(1900);
        setTimeout(() => { hideLoader(); showWelcome(); }, 1800);
      }
    }
  });
}

/* ================================================================ camera */
async function takePhoto() {
  if (mode === 'place') exitPlace();
  deselect();
  haptic(40);
  const flash = $('#flash');
  flash.classList.remove('go'); void flash.offsetWidth; flash.classList.add('go');
  const img = new Image();
  img.src = board.capture();
  await img.decode();
  const pad = Math.round(img.width * 0.05);
  const footer = Math.round(img.width * 0.2);
  const cv = document.createElement('canvas');
  cv.width = img.width + pad * 2; cv.height = img.height + pad + footer;
  const x = cv.getContext('2d');
  x.fillStyle = '#e8e8e8'; x.fillRect(0, 0, cv.width, cv.height);
  x.drawImage(img, pad, pad);
  const s = cv.width / 400;
  const stats = G.cityStats(R());
  const dayN = G.dayDiff(state.startDay, today()) + 1;
  x.fillStyle = '#090909';
  x.font = `800 ${Math.round(20 * s)}px Nunito, "PingFang TC", "Noto Sans TC", sans-serif`;
  x.fillText(realmId() === 'town' ? t('photoTitle') : `${t('appName')} · ${L(REALM_MAP[realmId()].name)}`, pad, img.height + pad + footer * 0.45);
  x.font = `600 ${Math.round(12 * s)}px Nunito, "PingFang TC", "Noto Sans TC", sans-serif`;
  x.fillStyle = '#7a7a7a';
  const d = new Date(now());
  x.fillText(`${d.getFullYear()}/${d.getMonth() + 1}/${d.getDate()} ${fmtTime(d)}  ·  ${t('photoDay', { n: dayN, p: stats.plants })}`, pad, img.height + pad + footer * 0.74);
  const url = cv.toDataURL('image/jpeg', 0.92);
  const fname = `simple-water-town-${today()}-${fmtTime(d).replace(':', '')}.jpg`;
  const m = openModal(`
    <h2>${t('photoTitle')}</h2>
    <div class="photo-frame animate__animated animate__zoomIn"><img src="${url}" alt="${esc(t('photoTitle'))}" /></div>
    <p class="note" style="margin-top:14px">${t('longPress')}</p>
    <div class="row" style="margin-top:10px">
      <button class="btn ghost block" data-a="save">${ICON.download}${t('savePhoto')}</button>
      ${navigator.share ? `<button class="btn block" data-a="share">${ICON.share}${t('sharePhoto')}</button>` : ''}
    </div>
    <div class="row end" style="margin-top:10px"><button class="btn ghost sm" data-close>${t('close')}</button></div>`);
  m.el.classList.add('photo-modal');
  m.el.addEventListener('click', async (e) => {
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (a === 'save') {
      const link = document.createElement('a'); link.href = url; link.download = fname; document.body.appendChild(link); link.click(); link.remove();
      toast(t('photoSaved'), { icon: ICON.camera });
    }
    if (a === 'share') {
      try {
        const blob = await (await fetch(url)).blob();
        const file = new File([blob], fname, { type: 'image/jpeg' });
        if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: t('photoTitle') });
        else await navigator.share({ title: t('photoTitle'), text: t('tagline') });
      } catch { /* cancelled */ }
    }
  });
}

/* ================================================================ welcome */
function showWelcome() {
  const m = openModal(`
    <div class="welcome-art"><img src="assets/plants/_sprout.png" alt="" /><img src="assets/plants/clover.png" alt="" /><img src="assets/plants/tulip.png" alt="" /></div>
    <h2 style="text-align:center">${t('welcomeTitle')}</h2>
    <div class="welcome-list">
      <div>${ICON.dropLine}<span>${t('welcome1')}</span></div>
      <div>${ICON.book}<span>${t('welcome2')}</span></div>
      <div>${ICON.leaf}<span>${t('welcome3')}</span></div>
      <div>${ICON.grid}<span>${t('welcome4')}</span></div>
    </div>
    <div class="seg" style="margin-bottom:12px"><button data-lang="zh" class="${getLang() === 'zh' ? 'on' : ''}">繁體中文</button><button data-lang="en" class="${getLang() === 'en' ? 'on' : ''}">English</button></div>
    <button class="btn primary block" data-a="start">${t('tutStart')}</button>
    <button class="btn ghost block" data-a="skip" style="margin-top:10px">${t('tutSkipAll')}</button>`, { dismissable: false });
  m.el.addEventListener('click', (e) => {
    const lb = e.target.closest('[data-lang]');
    if (lb) { changeLang(lb.dataset.lang); m.close(); setTimeout(showWelcome, 230); return; }
    const a = e.target.closest('[data-a]')?.dataset.a;
    if (!a) return;
    state.welcomed = true;
    if (a === 'skip') state.tutorialDone = true;
    save(); m.close();
    if (a === 'start') setTimeout(startTutorial, 300);
  });
}

/* ================================================================ beginner's tutorial */
// screen rectangle around a plant on the board (for the spotlight)
function plantRect(id) {
  const xy = id && board.plantXY(id);
  if (!xy) return null;
  const c = $('#cityCanvas').getBoundingClientRect();
  const s = Math.max(44, board.unitPx() * 0.9);
  return { left: c.left + xy[0] - s / 2, top: c.top + xy[1] - s * 0.6, right: c.left + xy[0] + s / 2, bottom: c.top + xy[1] + s * 0.6 };
}
function houseRect() {
  const xy = board.houseXY();
  const c = $('#cityCanvas').getBoundingClientRect();
  const s = Math.max(70, board.unitPx() * 1.6);
  return { left: c.left + xy[0] - s * 0.75, top: c.top + xy[1] - s * 0.8, right: c.left + xy[0] + s * 0.75, bottom: c.top + xy[1] + s * 0.6 };
}

function startTutorial() {
  if (tut?.running) return;
  closeAll();
  if (mode === 'place') exitPlace();
  deselect();
  switchTab('city');
  board.resetView();
  let mound = null;
  const step = (key, extra) => ({ title: () => t(`tut${key}T`), text: () => t(`tut${key}`), ...extra });
  const steps = [
    step('Drink', { target: () => $('#drinkBtn'), wait: 'drinkOpen' }),
    step('Sip', { target: () => $('#sipBtn'), wait: 'drank', retry: 0 }),
    step('Rain', { delay: 1500 }),
    step('Mound', {
      target: () => plantRect(mound),
      enter: () => {
        // the tutorial makes sure there is a mound to watch, even after a small sip
        const R0 = R();
        const old = R0.plants.find((p) => p.mound && !p.dead);
        if (old) mound = old.id;
        else {
          const p = G.spawnNatural(R0, now());
          if (p) { mound = p.id; save(); board.sync(R0, now()); setTimeout(() => board.sparkle(p.id), 100); }
        }
      },
    }),
    step('Drink2', { target: () => $('#drinkBtn'), wait: 'drinkOpen' }),
    step('Sip2', { target: () => $('#sipBtn'), wait: 'drank', retry: 4 }),
    step('Grew', { target: () => plantRect(mound), delay: 3800 }),
    step('Hud', { target: () => $('#hudCard') }),
    step('Bottle', { target: () => $('#drinkBtn'), wait: 'drinkOpen' }),
    step('AddBottle', { target: () => $('.bottle-card.add'), wait: 'bottleEditor', retry: 8 }),
    step('BottleForm', { target: () => $('#bName')?.closest('.sheet'), wait: 'bottleSaved', retry: 8, pad: 0 }),
    step('Gulp', { target: () => $('#gulpBtn'), retry: 12, delay: 350 }),
    step('Diary', { target: () => $('.tab[data-tab="diary"]'), enter: () => closeAll() }),
    step('Shop', { target: () => $('.tab[data-tab="shop"]') }),
    step('House', { target: houseRect }),
    step('Safe', {}),
  ];
  tut = createTutorial({
    steps,
    onEnd: (done) => {
      state.tutorialDone = true; save();
      tut = null;
      if (done) { confetti(50); toast(t('tutFinished'), { icon: ICON.star, ms: 3600 }); }
    },
  });
  tut.start();
}

// handy for debugging in the console
window.WT = { get state() { return state; }, G, save, renderAll, selectPlant, get board() { return board; } };
