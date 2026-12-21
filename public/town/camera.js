// The camera maths, shared by the town and the room scene. Pure: numbers in, numbers out, no DOM,
// so the same rules move the host's town camera, the phone's follow camera and the room's letterbox,
// and the tests can run them. A view is { l, t, w, h } in screen pixels. A rect is { L, T, R, B }.
(() => {
  /** The zoom that fits a w by h area inside aw by ah, leaving a margin (1 means edge to edge). */
  function fitZoom(aw, ah, w, h, margin) {
    return Math.min(aw / w, ah / h) * (margin ?? 1);
  }

  /** The zoom a phone follows at: close enough to read a toast, scaled to the screen. */
  function followZoom(view) {
    return Math.min(2.4, Math.max(1.05, 1.3 * Math.min(view.w / 390, view.h / 844)));
  }

  /**
   * Frame a rect: ease the zoom toward the one that fits it, and give the shift that centres it.
   * cur is the current zoom. lo and hi clamp the target zoom (skip with free: true, for the map).
   * inset keeps clear of a HUD at the top, a tray at the bottom and a panel on the right. Returns the new zoom and a
   * screen-pixel shift to add to the camera position.
   */
  function frame({ view, inset, rect, z, lo, hi, free, margin, kz, kp }) {
    const inT = (inset && inset.t) || 0, inB = (inset && inset.b) || 0, inR = (inset && inset.r) || 0;
    const aw = Math.max(120, view.w - inR), ah = Math.max(120, view.h - inT - inB);
    const w = Math.max(1, rect.R - rect.L), h = Math.max(1, rect.B - rect.T);
    let tz = z * fitZoom(aw, ah, w, h, margin);
    if (!free) tz = Math.min(hi, Math.max(lo, tz));
    return {
      z: z + (tz - z) * (kz ?? 0.07),
      dx: (view.l + aw / 2 - (rect.L + w / 2)) * (kp ?? 0.09),
      dy: (view.t + inT + ah / 2 - (rect.T + h / 2)) * (kp ?? 0.09),
    };
  }

  /** Follow a point on screen: keep it at anchorY of the way down the view. Returns the shift to add. */
  function follow({ view, point, anchorY, k }) {
    const ay = anchorY ?? 0.55;
    return { dx: (view.l + view.w / 2 - point.x) * k, dy: (view.t + view.h * ay - point.y) * k };
  }

  /** A stage that keeps its shape inside the screen: scale and offsets that centre it. */
  function letterbox(vw, vh, sw, sh) {
    const s = Math.min(vw / sw, vh / sh);
    return { s, tx: (vw - sw * s) / 2, ty: (vh - sh * s) / 2 };
  }

  /** A window onto a wide stage that slides to keep a centre in view and never past either edge. */
  function slide(vw, span, scale, center) {
    return Math.min(0, Math.max(vw - span * scale, vw / 2 - center * scale));
  }

  const api = { fitZoom, followZoom, frame, follow, letterbox, slide };
  if (typeof window !== 'undefined') window.ToastCamera = api;
  if (typeof module !== 'undefined') module.exports = api;
})();
