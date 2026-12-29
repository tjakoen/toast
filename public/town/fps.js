// A frame time readout for measuring a real phone, where there is no dev tools window. Open a page
// with ?fps in its address to turn it on for this tab. It shows the last five seconds of frames.
(() => {
  const KEY = 'toast:fps';
  try {
    if (new URLSearchParams(location.search).has('fps')) sessionStorage.setItem(KEY, '1');
    if (sessionStorage.getItem(KEY) !== '1') return;
  } catch { return; }
  const box = document.createElement('output');
  box.id = 'fps';
  box.style.cssText = 'position:fixed;left:6px;top:6px;z-index:99;padding:4px 8px;border-radius:6px;background:#000c;color:#fff;font:14px/1.35 monospace;pointer-events:none;white-space:pre';
  document.body.appendChild(box);
  let frames = [];
  let last = performance.now();
  const tick = (now) => {
    frames.push(now - last);
    last = now;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  setInterval(() => {
    if (!frames.length) return;
    const sorted = [...frames].sort((a, b) => a - b);
    const at = (q) => sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * q))].toFixed(1);
    box.textContent = `median ${at(0.5)} ms\np95    ${at(0.95)} ms\n${frames.length} frames / 5 s`;
    frames = [];
  }, 5000);
})();
