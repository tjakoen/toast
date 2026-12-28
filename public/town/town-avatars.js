// Draws a toast from the scene metadata: legs, body, blink, hat. Pure markup, no room state.

import { S } from './town-state.js';

// ---------------------------------------------------------------- avatars

export function toastParts(avatar, w, hatOverride) {
  const [rawBase, rawHat] = String(avatar).split('.');
  const base = S.meta.chars[rawBase] ? rawBase : 'toast-butter';
  const m = S.meta.chars[base];
  const s = w / m.w;
  const bh = (m.cut + 4) * s, lt = m.legTop * s, H = (m.legTop + m.legH) * s;
  const url = (side) => S.meta.legUrl.replace('{base}', base).replace('{side}', side);
  let html = `<div class="tw" style="width:${w}px;height:${H.toFixed(1)}px">`
    + `<img class="lg L" src="${url('L')}" alt="" style="top:${lt.toFixed(1)}px;transform-origin:${(m.hipL * s).toFixed(1)}px 0">`
    + `<img class="lg R" src="${url('R')}" alt="" style="top:${lt.toFixed(1)}px;transform-origin:${(m.hipR * s).toFixed(1)}px 0">`
    + `<img class="bd" src="${S.meta.bodyUrl.replace('{base}', base)}" alt="" style="height:${bh.toFixed(1)}px">`
    // The eyes close for a moment now and then, each toast on its own beat.
    + `<img class="bk" src="${S.meta.bodyUrl.replace('{base}', base).replace('-body', '-blink')}" alt="" style="height:${bh.toFixed(1)}px;--bk:-${(Math.random() * 4.6).toFixed(2)}s" onerror="this.remove()">`;
  const hat = hatOverride || rawHat;
  if (hat && m.crownX !== undefined && S.meta.hats[hat]) {
    const c = S.meta.hats[hat], [hw, hh] = S.meta.hatSizes[hat];
    const ww = m.w * c.w * s, h = hh * ww / hw;
    const left = (m.crownX + c.dx) * s - ww / 2, top = (m.crownY + c.sink) * s - h;
    html += `<img class="hat live-hat" src="${S.meta.hatUrl.replace('{hat}', hat)}" alt="" style="left:${left.toFixed(1)}px;top:${top.toFixed(1)}px;width:${ww.toFixed(1)}px;height:${h.toFixed(1)}px">`;
  }
  return { html: html + '</div>', H };
}

/** A standing toast for pickers: no town needed, only the scene's metadata. */
export function previewToast(avatar, w, hatOverride) {
  const { html, H } = toastParts(avatar, w, hatOverride);
  const box = document.createElement('span');
  box.className = 'toast-preview';
  box.style.cssText = `position:relative;display:inline-block;width:${w}px;height:${H}px`;
  box.innerHTML = html;
  for (const img of box.querySelectorAll('img')) img.style.position = 'absolute';
  for (const img of box.querySelectorAll('img:not(.hat)')) img.style.left = '0';
  for (const img of box.querySelectorAll('img.lg,img.bd')) img.style.width = '100%';
  return box;
}

export const SEASONS = ['valentines', 'easter', 'halloween', 'christmas'];
export function hatForSeason(name) {
  if (name === 'christmas') return 'santa';
  if (name === 'halloween') return 'witch';
  if (name === 'valentines') return 'valentines-headband';
  if (name === 'easter') return 'easter-bunny-ears';
  return '';
}
export function seasonHat() {
  return hatForSeason(S.season);
}
