// Keep a Split Decision draft and keyboard focus across htmx out-of-band stage swaps.
(() => {
  let focusKey = null;
  let draft = null;

  const fieldValue = (form, name) => (form?.querySelector(`input[name="${name}"]`)?.value ?? '');

  const keyOf = (el) => {
    if (!(el instanceof HTMLElement) || !el.closest('#stage')) return null;
    if (el.id) return { id: el.id };
    if (el instanceof HTMLTextAreaElement) {
      const form = el.closest('form');
      return { tag: 'textarea', t: fieldValue(form, 't'), round: fieldValue(form, 'round'), game: fieldValue(form, 'game') };
    }
    if (el instanceof HTMLButtonElement) {
      const form = el.closest('form');
      return { tag: 'button', t: fieldValue(form, 't'), choice: fieldValue(form, 'choice'), text: (el.textContent ?? '').trim() };
    }
    return null;
  };

  const find = (k) => {
    if (!k) return null;
    if (k.id) return document.getElementById(k.id);
    for (const form of document.querySelectorAll('#stage form')) {
      if (fieldValue(form, 't') !== k.t) continue;
      if (k.tag === 'textarea') {
        const ta = form.querySelector('textarea[name="text"]');
        if (ta && fieldValue(form, 'round') === k.round && fieldValue(form, 'game') === k.game) return ta;
      } else if (k.tag === 'button') {
        if (fieldValue(form, 'choice') !== k.choice) continue;
        const btn = form.querySelector('button');
        if (btn && (btn.textContent ?? '').trim() === k.text) return btn;
      }
    }
    return null;
  };

  const capture = () => {
    const active = document.activeElement;
    if (active instanceof HTMLElement) focusKey = keyOf(active);
    const ta = document.querySelector('#stage textarea[name="text"]');
    if (ta instanceof HTMLTextAreaElement && ta.value) {
      const form = ta.closest('form');
      draft = {
        round: fieldValue(form, 'round'),
        game: fieldValue(form, 'game'),
        value: ta.value,
        start: ta.selectionStart,
        end: ta.selectionEnd,
      };
    }
  };

  const restore = () => {
    const stage = document.getElementById('stage');
    if (!stage) return;
    let target = null;
    if (draft) {
      const ta = stage.querySelector('textarea[name="text"]');
      const form = ta?.closest('form');
      if (ta instanceof HTMLTextAreaElement && form && fieldValue(form, 'round') === draft.round && fieldValue(form, 'game') === draft.game) {
        if (!ta.value) ta.value = draft.value;
        try { ta.setSelectionRange(draft.start, Math.min(draft.end, ta.value.length)); } catch { /* ignore */ }
        target = ta;
      } else if (!ta) {
        draft = null;
      }
    }
    if (!target) target = find(focusKey);
    if (target instanceof HTMLElement && target.getClientRects().length
      && (document.activeElement === document.body || document.activeElement === document.documentElement)) {
      target.focus();
    }
    focusKey = null;
  };

  for (const ev of ['htmx:oobBeforeSwap', 'htmx:beforeSwap']) document.addEventListener(ev, capture);
  const after = () => requestAnimationFrame(restore);
  for (const ev of ['htmx:oobAfterSwap', 'htmx:afterSwap']) document.addEventListener(ev, after);
  document.addEventListener('submit', (e) => {
    if (e.target instanceof HTMLFormElement && e.target.querySelector('textarea[name="text"]')) draft = null;
  }, true);
})();
