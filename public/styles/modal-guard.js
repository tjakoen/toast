// A dialog that appears under a finger can catch a tap meant for the card it replaced, and one such
// tap voted for a host. For the first moments after any modal appears, taps on it do nothing.
(function () {
  var GUARD_MS = 600;
  function guard(el) {
    if (!el || el.nodeType !== 1 || el.dataset.fresh) return;
    el.dataset.fresh = '1';
    setTimeout(function () { delete el.dataset.fresh; }, GUARD_MS);
  }
  function scan(node) {
    if (node.nodeType !== 1) return;
    if (node.matches('[aria-modal="true"]')) guard(node);
    node.querySelectorAll('[aria-modal="true"]').forEach(guard);
  }
  new MutationObserver(function (list) {
    list.forEach(function (m) { m.addedNodes.forEach(scan); });
  }).observe(document.documentElement, { childList: true, subtree: true });
  document.addEventListener('click', function (e) {
    var t = e.target;
    if (t && t.closest && t.closest('[aria-modal="true"][data-fresh]')) { e.preventDefault(); e.stopPropagation(); }
  }, true);
})();
