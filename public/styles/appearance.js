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
  apply();
  document.addEventListener('DOMContentLoaded', () => {
    const label = document.createElement('label');
    label.className = 'toast-appearance';
    label.textContent = 'Appearance ';
    const select = document.createElement('select');
    for (const choice of choices) {
      select.add(new Option(choice[0].toUpperCase() + choice.slice(1), choice));
    }
    select.value = mode;
    select.addEventListener('change', () => {
      mode = select.value;
      apply();
      try { localStorage.setItem(key, mode); } catch {}
    });
    label.append(select);
    (document.querySelector('main') ?? document.body).append(label);
  });
})();
