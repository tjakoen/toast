(() => {
  const key = 'toast:appearance';
  const choices = ['system', 'light', 'dark'];
  let mode = 'system';
  try {
    const saved = localStorage.getItem(key);
    if (choices.includes(saved)) mode = saved;
  } catch {
    // The control still works when browser storage is unavailable.
  }
  const apply = () => {
    if (mode === 'system') delete document.documentElement.dataset.colorScheme;
    else document.documentElement.dataset.colorScheme = mode;
  };
  const sync = () => {
    document.querySelectorAll('.toast-appearance select').forEach((select) => {
      if (select.value !== mode) select.value = mode;
    });
    document.dispatchEvent(new CustomEvent('toast:appearance', { detail: mode }));
  };
  const set = (next) => {
    if (!choices.includes(next)) return;
    const changed = next !== mode;
    mode = next;
    apply();
    try { localStorage.setItem(key, mode); } catch {}
    sync();
    if (!changed) return;
  };
  apply();
  window.ToastAppearance = {
    choices: [...choices],
    get value() { return mode; },
    set,
  };
  window.addEventListener('storage', (e) => {
    if (e.key === key && (e.newValue === null || choices.includes(e.newValue))) {
      mode = e.newValue && choices.includes(e.newValue) ? e.newValue : 'system';
      apply();
      sync();
    }
  });
  document.addEventListener('DOMContentLoaded', () => {
    // Host and phone pages contain the town, whose Settings plaque owns appearance there.
    if (document.querySelector('#town')) return;
    const label = document.createElement('label');
    label.className = 'toast-appearance';
    label.textContent = 'Appearance ';
    const select = document.createElement('select');
    for (const choice of choices) {
      select.add(new Option(choice[0].toUpperCase() + choice.slice(1), choice));
    }
    select.value = mode;
    select.addEventListener('change', () => set(select.value));
    label.append(select);
    (document.querySelector('main') ?? document.body).append(label);
    sync();
  });
})();
