// The toast rig. A toast is a body and two legs, and its moves (run, air, land, punch, stun) are clips
// written as data in toast-rig.json: seconds, easing, and keyframes per part. This turns that data into
// CSS keyframes once, so a crowd of toasts costs the browser nothing extra per toast.
// A clip plays while its class (.run, .air, .land, .punch, .stun) is on the toast's .ap element.
(() => {
  function compile(rig, scope) {
    let css = '';
    for (const [name, clip] of Object.entries(rig.clips)) {
      for (const [part, track] of Object.entries(clip.tracks)) {
        const frames = track.frames.map((f) => {
          const { at, ...props } = f;
          return `${at}%{${Object.entries(props).map(([k, v]) => `${k}:${v}`).join(';')}}`;
        }).join('');
        const id = `rig-${name}-${part}`;
        const loop = clip.loop ? 'infinite' : '1';
        const dir = clip.alternate ? ' alternate' : '';
        const delay = track.delay ? ` ${track.delay}s` : '';
        css += `@keyframes ${id}{${frames}}\n${scope}.${name} ${rig.parts[part]}{animation:${id} ${clip.seconds}s ${clip.ease || 'linear'}${delay} ${loop}${dir};${track.style || ''}}\n`;
      }
    }
    return css;
  }

  async function load(url, scope) {
    const rig = await (await fetch(url, { cache: 'no-cache' })).json();
    const el = document.createElement('style');
    el.dataset.rig = 'toast';
    el.textContent = compile(rig, scope || '.rk-floor .ap');
    document.head.appendChild(el);
    return rig;
  }

  window.ToastRig = { load, compile };
})();
