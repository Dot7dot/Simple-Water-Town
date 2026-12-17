// The beginner's tutorial: a spotlight on one thing at a time and a small speech card.
// A step either waits for the player to do something (wait: an event name the app emits)
// or shows a "next" button. Everything outside the spotlight is blocked while it runs.
import { t } from './i18n.js';

const PAD = 8;

export function createTutorial({ steps, onEnd }) {
  let root, hole, ring, cap, bubble, blocks;
  let index = -1;
  let showAt = 0;          // the current step appears after its delay
  let missingSince = 0;    // how long the step's target has been gone
  let side = null;         // where the card sits for this step ('above' / 'below'), kept so it never flickers
  let raf = 0;
  let running = false;

  function build() {
    root = document.createElement('div');
    root.className = 'tut';
    root.innerHTML = `
      <div class="tut-hole"></div><div class="tut-ring"></div>
      <div class="tut-block"></div><div class="tut-block"></div><div class="tut-block"></div><div class="tut-block"></div>
      <div class="tut-cap"></div>
      <div class="tut-bubble" role="dialog" aria-live="polite"></div>`;
    document.body.appendChild(root);
    hole = root.querySelector('.tut-hole');
    ring = root.querySelector('.tut-ring');
    cap = root.querySelector('.tut-cap');
    bubble = root.querySelector('.tut-bubble');
    blocks = [...root.querySelectorAll('.tut-block')];
    bubble.addEventListener('click', (e) => {
      const a = e.target.closest('[data-tut]')?.dataset.tut;
      if (a === 'next') go(index + 1);
      if (a === 'skip') end(false);
    });
  }

  function rectOf(target) {
    const r = typeof target === 'function' ? target() : target;
    if (!r) return null;
    if (r instanceof Element) {
      if (!r.isConnected) return null;
      const b = r.getBoundingClientRect();
      if (!b.width && !b.height) return null;
      return b;
    }
    return r;
  }

  function renderBubble(step) {
    const n = steps.length;
    bubble.innerHTML = `
      <div class="tut-top"><span class="tut-count">${t('tutStep', { i: index + 1, n })}</span>
        <button class="tut-skip" data-tut="skip">${t('tutSkip')}</button></div>
      <div class="tut-title">${step.title()}</div>
      <p class="tut-text">${step.text()}</p>
      ${step.wait ? `<div class="tut-hint">${t('tutDoIt')}</div>`
        : `<button class="btn primary sm tut-next" data-tut="next">${index === n - 1 ? t('tutDone') : t('tutNext')}</button>`}
      <div class="tut-dots">${steps.map((_, i) => `<i class="${i === index ? 'on' : i < index ? 'done' : ''}"></i>`).join('')}</div>`;
  }

  function go(i) {
    if (!running) return;
    if (i >= steps.length) { end(true); return; }
    index = i;
    const step = steps[i];
    missingSince = 0;
    side = null;
    showAt = performance.now() + (step.delay || 0);
    root.classList.remove('show');
    renderBubble(step);
    if (step.enter) setTimeout(() => { if (running && index === i) step.enter(); }, step.delay || 0);
  }

  function place(r, step) {
    const W = innerWidth, H = innerHeight;
    let x = W / 2, y = H / 2, w = 0, h = 0;
    if (r) {
      const p = step.pad ?? PAD;
      x = Math.max(4, r.left - p); y = Math.max(4, r.top - p);
      w = Math.min(W - 4, r.right + p) - x; h = Math.min(H - 4, r.bottom + p) - y;
    }
    const set = (el, l, tp, wd, ht) => { el.style.left = `${l}px`; el.style.top = `${tp}px`; el.style.width = `${Math.max(0, wd)}px`; el.style.height = `${Math.max(0, ht)}px`; };
    set(hole, x, y, w, h);
    set(ring, x, y, w, h);
    ring.style.display = r ? '' : 'none';
    // four blockers around the hole; the cap blocks the hole too when the step only wants "next"
    set(blocks[0], 0, 0, W, y);
    set(blocks[1], 0, y + h, W, H - y - h);
    set(blocks[2], 0, y, x, h);
    set(blocks[3], x + w, y, W - x - w, h);
    set(cap, x, y, w, h);
    cap.style.display = step.wait ? 'none' : '';
    // the card goes above or below the spotlight, wherever there is more room. Once a side is
    // chosen it stays for the whole step (a dancing plant moves a little every frame, and the
    // card must not jump back and forth); it only moves when that side no longer has room.
    const bh = bubble.offsetHeight;
    const top = 12 + (parseFloat(getComputedStyle(document.documentElement).getPropertyValue('--safe-t')) || 0);
    let by;
    if (!r) by = (H - bh) / 2;
    else {
      const fitsAbove = y - 14 - bh >= top;
      const fitsBelow = H - (y + h) - 14 >= bh + 12;
      const SLACK = 10;   // a kept side may be a little short before the card gives up on it
      const keep = (side === 'above' && y - 14 - bh >= top - SLACK)
        || (side === 'below' && H - (y + h) - 14 >= bh + 12 - SLACK);
      if (!keep) {
        side = fitsAbove && (y > H - y - h || !fitsBelow) ? 'above' : fitsBelow ? 'below' : null;
      }
      by = side === 'above' ? y - 14 - bh : side === 'below' ? y + h + 14 : top;
    }
    bubble.style.top = `${Math.round(by)}px`;
  }

  function tick() {
    if (!running) return;
    raf = requestAnimationFrame(tick);
    const step = steps[index];
    if (!step) return;
    // another window (a plant card, a confirm box…) is on top: wait until it is closed
    const busy = !!document.querySelector('#layer .modal');
    const tnow = performance.now();
    if (busy || tnow < showAt) { root.classList.remove('show'); return; }
    const r = step.target ? rectOf(step.target) : null;
    if (step.target && !r) {
      root.classList.remove('show');
      if (!missingSince) missingSince = tnow;
      else if (tnow - missingSince > 700 && step.retry != null) go(step.retry);
      return;
    }
    missingSince = 0;
    place(r, step);
    root.classList.add('show');
  }

  function end(done) {
    if (!running) return;
    running = false;
    cancelAnimationFrame(raf);
    root.classList.remove('show');
    setTimeout(() => root.remove(), 250);
    onEnd && onEnd(done);
  }

  return {
    start(i = 0) {
      if (running) return;
      build();
      running = true;
      go(i);
      raf = requestAnimationFrame(tick);
    },
    // the app tells the tutorial what the player just did
    emit(evt) {
      if (!running) return;
      const step = steps[index];
      if (step && step.wait === evt) go(index + 1);
    },
    get running() { return running; },
    get step() { return index; },
  };
}
