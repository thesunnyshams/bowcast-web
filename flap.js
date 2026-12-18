// Bowcast split-flap board helpers, shared by the landing page and the map.
//
// Markup first: every tile is rendered with its final character already in
// place, so without JS (or with reduced motion) the board simply reads. The
// animation is an enhancement that cycles each tile through the drum in order
// and lands on the character it already holds.

import { bowGaugeLevel } from './bowgauge.js';
import { sunPositionDeg } from './core/solar.js';

const DRUM = ' ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789%:.-';
const SHORT_16 = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];
const LONG_16 = ['north', 'north-northeast', 'northeast', 'east-northeast', 'east', 'east-southeast', 'southeast', 'south-southeast',
  'south', 'south-southwest', 'southwest', 'west-southwest', 'west', 'west-northwest', 'northwest', 'north-northwest'];

export const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (m) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[m]));

/** Chance band for a value, in the gauge's own words (unlikely, slim, fair, good, strong). */
export function band(value, display = 'chance') {
  return bowGaugeLevel(value, display);
}

/** One tile per character. `tileCls` goes on every tile (a status color, say). */
export function flapChars(text, cls = '', tileCls = '') {
  const tile = tileCls ? `flap ${tileCls}` : 'flap';
  return `<span class="flaps ${cls}" aria-hidden="true">${[...String(text)].map((c) =>
    `<span class="${tile}" data-c="${esc(c)}">${c === ' ' ? '&nbsp;' : esc(c)}</span>`).join('')}</span>`;
}

/** One wide tile holding a whole word or name. */
export function flapWide(text, cls = '') {
  return `<span class="flap wide ${cls}" data-w="1" aria-hidden="true"><span>${esc(text)}</span></span>`;
}

/** Which way to face for a bow right now: the antisolar compass point, or why not. */
export function lookNow(lat, lon, when = new Date()) {
  const { elevation, azimuth } = sunPositionDeg(when, lat, lon);
  if (elevation <= 0) return { ok: false, short: 'DARK', words: 'Sun is down' };
  if (elevation >= 42) return { ok: false, short: 'SUN HIGH', words: 'Sun above 42°, no bow possible' };
  const idx = Math.round((((azimuth + 180) % 360) / 22.5)) % 16;
  return { ok: true, short: `FACE ${SHORT_16[idx]}`, words: `Face ${LONG_16[idx]}`, elevation };
}

const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Cycle every tile under `root` into place. Character tiles step through the
 * drum in order (a few positions before their target, as a real flap does);
 * wide tiles fold once from blank. Rows start one after another.
 */
export function runFlaps(root, { rowSelector = null, rowDelay = 110, step = 62 } = {}) {
  if (!root || reduced() || document.visibilityState !== 'visible') return;
  const groups = rowSelector ? [...root.querySelectorAll(rowSelector)] : [root];
  groups.forEach((group, gi) => {
    const start = gi * rowDelay;
    group.querySelectorAll('.flap').forEach((tile, ti) => {
      const delay = start + ti * 24;
      if (tile.dataset.w) {
        const inner = tile.firstElementChild;
        if (!inner) return;
        inner.style.visibility = 'hidden';
        setTimeout(() => { inner.style.visibility = ''; fold(tile); }, delay + 260);
        return;
      }
      const target = tile.dataset.c ?? '';
      const ti0 = Math.max(0, DRUM.indexOf(target.toUpperCase()));
      const steps = 3 + ((ti + gi) % 5);
      let i = 0;
      tile.textContent = ' ';
      const tick = () => {
        i += 1;
        const at = i >= steps ? ti0 : (ti0 - (steps - i) + DRUM.length) % DRUM.length;
        const ch = i >= steps ? target : DRUM[at];
        tile.textContent = ch === ' ' ? ' ' : ch;
        fold(tile);
        if (i < steps) setTimeout(tick, step);
      };
      setTimeout(tick, delay);
    });
  });
}

let flip = false;
function fold(tile) {
  // Alternate two class names so the animation restarts without a reflow.
  flip = !flip;
  tile.classList.remove('is-flipping', 'is-flipping-b');
  tile.classList.add(flip ? 'is-flipping' : 'is-flipping-b');
  // Belt and braces: if the page is backgrounded mid-fold the CSS animation
  // pauses, so the class is also cleared on a timer and no tile can stay
  // half covered.
  clearTimeout(tile._foldTimer);
  tile._foldTimer = setTimeout(() => tile.classList.remove('is-flipping', 'is-flipping-b'), 160);
}
