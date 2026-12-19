// The BATCH composition engine, ported to Workers. Ported from batch/render/render.ts.
//
// What changed from BATCH: no node:fs directory walk and no Bun.file read. Templates arrive as
// bundled strings in `templates`, because a Worker has no filesystem and HTMLRewriter is built
// in. The two passes, the binding vocabulary and the safety guards are BATCH's (docs/overview.md).
//
// Workers' HTMLRewriter returns attribute values as written ("&amp;" stays "&amp;") where Bun
// decodes them. The audit of this port (artifacts/reviews/2026-12-19-m0-spike-audit.md) found
// that, the prop-attr-* URL bypass, the unvalidated prop-as tag and the guessed slot markers;
// each is fixed here and worth carrying back to BATCH.
//
// It imports nothing, so it sits below room-state.ts, fragments.ts and room.ts.

export type MissingMode = 'ignore' | 'warn' | 'throw';
export interface RenderConfig {
  // component name (hyphenated, e.g. "t-player") to template source text
  templates: Record<string, string>;
  missing: MissingMode;
  // Drop HTML comments from template source as it loads, leaving script and style bodies alone.
  stripComments?: boolean;
}

const RAW_TEXT_ELEMENT = /<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi;
const HTML_COMMENT = /<!--[\s\S]*?-->/g;

export function stripHtmlComments(html: string): string {
  let out = '';
  let cursor = 0;
  for (const match of html.matchAll(RAW_TEXT_ELEMENT)) {
    out += html.slice(cursor, match.index).replace(HTML_COMMENT, '');
    out += match[0];
    cursor = match.index + match[0].length;
  }
  return out + html.slice(cursor).replace(HTML_COMMENT, '');
}

// Probe the runtime once: does getAttribute hand back entity-encoded text? workerd does, Bun does not.
let attrsEncodedProbe: Promise<boolean> | null = null;
function attrsAreEncoded(): Promise<boolean> {
  attrsEncodedProbe ??= (async () => {
    let encoded = false;
    await new HTMLRewriter()
      .on('[data-probe]', { element(el) { encoded = el.getAttribute('data-probe') === '&amp;'; } })
      .transform(new Response('<i data-probe="&amp;"></i>'))
      .text();
    return encoded;
  })();
  return attrsEncodedProbe;
}

// HTML4 named character references (Python html.entities.name2codepoint) plus apos.
const NAMED_ENTITIES: Record<string, string> = {
  AElig: 'Æ', Aacute: 'Á', Acirc: 'Â', Agrave: 'À', Alpha: 'Α', Aring: 'Å', Atilde: 'Ã', 
  Auml: 'Ä', Beta: 'Β', Ccedil: 'Ç', Chi: 'Χ', Dagger: '‡', Delta: 'Δ', ETH: 'Ð', Eacute: 'É', 
  Ecirc: 'Ê', Egrave: 'È', Epsilon: 'Ε', Eta: 'Η', Euml: 'Ë', Gamma: 'Γ', Iacute: 'Í', 
  Icirc: 'Î', Igrave: 'Ì', Iota: 'Ι', Iuml: 'Ï', Kappa: 'Κ', Lambda: 'Λ', Mu: 'Μ', Ntilde: 'Ñ', 
  Nu: 'Ν', OElig: 'Œ', Oacute: 'Ó', Ocirc: 'Ô', Ograve: 'Ò', Omega: 'Ω', Omicron: 'Ο', 
  Oslash: 'Ø', Otilde: 'Õ', Ouml: 'Ö', Phi: 'Φ', Pi: 'Π', Prime: '″', Psi: 'Ψ', Rho: 'Ρ', 
  Scaron: 'Š', Sigma: 'Σ', THORN: 'Þ', Tau: 'Τ', Theta: 'Θ', Uacute: 'Ú', Ucirc: 'Û', 
  Ugrave: 'Ù', Upsilon: 'Υ', Uuml: 'Ü', Xi: 'Ξ', Yacute: 'Ý', Yuml: 'Ÿ', Zeta: 'Ζ', aacute: 'á', 
  acirc: 'â', acute: '´', aelig: 'æ', agrave: 'à', alefsym: 'ℵ', alpha: 'α', amp: '&', and: '∧', 
  ang: '∠', aring: 'å', asymp: '≈', atilde: 'ã', auml: 'ä', bdquo: '„', beta: 'β', brvbar: '¦', 
  bull: '•', cap: '∩', ccedil: 'ç', cedil: '¸', cent: '¢', chi: 'χ', circ: 'ˆ', clubs: '♣', 
  cong: '≅', copy: '©', crarr: '↵', cup: '∪', curren: '¤', dArr: '⇓', dagger: '†', darr: '↓', 
  deg: '°', delta: 'δ', diams: '♦', divide: '÷', eacute: 'é', ecirc: 'ê', egrave: 'è', 
  empty: '∅', emsp: ' ', ensp: ' ', epsilon: 'ε', equiv: '≡', eta: 'η', eth: 'ð', euml: 'ë', 
  euro: '€', exist: '∃', fnof: 'ƒ', forall: '∀', frac12: '½', frac14: '¼', frac34: '¾', 
  frasl: '⁄', gamma: 'γ', ge: '≥', gt: '>', hArr: '⇔', harr: '↔', hearts: '♥', hellip: '…', 
  iacute: 'í', icirc: 'î', iexcl: '¡', igrave: 'ì', image: 'ℑ', infin: '∞', int: '∫', iota: 'ι', 
  iquest: '¿', isin: '∈', iuml: 'ï', kappa: 'κ', lArr: '⇐', lambda: 'λ', lang: '〈', laquo: '«', 
  larr: '←', lceil: '⌈', ldquo: '“', le: '≤', lfloor: '⌊', lowast: '∗', loz: '◊', lrm: '‎', 
  lsaquo: '‹', lsquo: '‘', lt: '<', macr: '¯', mdash: '—', micro: 'µ', middot: '·', minus: '−', 
  mu: 'μ', nabla: '∇', nbsp: ' ', ndash: '–', ne: '≠', ni: '∋', not: '¬', notin: '∉', nsub: '⊄', 
  ntilde: 'ñ', nu: 'ν', oacute: 'ó', ocirc: 'ô', oelig: 'œ', ograve: 'ò', oline: '‾', omega: 'ω', 
  omicron: 'ο', oplus: '⊕', or: '∨', ordf: 'ª', ordm: 'º', oslash: 'ø', otilde: 'õ', otimes: '⊗', 
  ouml: 'ö', para: '¶', part: '∂', permil: '‰', perp: '⊥', phi: 'φ', pi: 'π', piv: 'ϖ', 
  plusmn: '±', pound: '£', prime: '′', prod: '∏', prop: '∝', psi: 'ψ', quot: '"', rArr: '⇒', 
  radic: '√', rang: '〉', raquo: '»', rarr: '→', rceil: '⌉', rdquo: '”', real: 'ℜ', reg: '®', 
  rfloor: '⌋', rho: 'ρ', rlm: '‏', rsaquo: '›', rsquo: '’', sbquo: '‚', scaron: 'š', sdot: '⋅', 
  sect: '§', shy: '­', sigma: 'σ', sigmaf: 'ς', sim: '∼', spades: '♠', sub: '⊂', sube: '⊆', 
  sum: '∑', sup: '⊃', sup1: '¹', sup2: '²', sup3: '³', supe: '⊇', szlig: 'ß', tau: 'τ', 
  there4: '∴', theta: 'θ', thetasym: 'ϑ', thinsp: ' ', thorn: 'þ', tilde: '˜', times: '×', 
  trade: '™', uArr: '⇑', uacute: 'ú', uarr: '↑', ucirc: 'û', ugrave: 'ù', uml: '¨', upsih: 'ϒ', 
  upsilon: 'υ', uuml: 'ü', weierp: '℘', xi: 'ξ', yacute: 'ý', yen: '¥', yuml: 'ÿ', zeta: 'ζ', 
  zwj: '‍', zwnj: '‌',
  apos: "'",
};

/** Decode the HTML entities a runtime left in an attribute value. */
export function decodeEntities(s: string): string {
  return s.replace(/&(?:#x([0-9a-f]+)|#(\d+)|([a-z][a-z0-9]*));/gi, (m, hex?: string, dec?: string, name?: string) => {
    if (hex !== undefined || dec !== undefined) {
      const code = hex !== undefined ? parseInt(hex, 16) : parseInt(dec!, 10);
      return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : m;
    }
    return NAMED_ENTITIES[name!] ?? m;
  });
}

interface Resolved {
  found: boolean;
  value: unknown;
}
function resolvePath(obj: unknown, path: string): Resolved {
  if (path === '' || path === '.') return { found: true, value: obj };
  let cur: any = obj;
  for (const key of path.split('.')) {
    if (cur == null || !Object.hasOwn(Object(cur), key)) return { found: false, value: undefined };
    cur = cur[key];
  }
  return { found: true, value: cur };
}
function format(v: unknown): string {
  if (v == null) return '';
  if (v instanceof Date) return v.toISOString();
  return String(v);
}

// A data-driven javascript: or data: scheme is an XSS vector that quote-escaping does not stop.
const URL_ATTRS = new Set([
  'href', 'src', 'action', 'formaction', 'xlink:href', 'poster', 'background', 'ping',
  'hx-get', 'hx-post', 'hx-put', 'hx-patch', 'hx-delete',
]);
const SAFE_URL = /^(?:https?:|mailto:|tel:|\/|\.\/|\.\.\/|#|\?)/i;
const LIST_ATTRS = new Set(['ping']);
const BLOCKED_ATTRS = new Set(['srcdoc']);
/** One destination policy for both data-bind-* and prop-attr-*: no event handlers, no HTML-bearing attributes. */
function attrAllowed(attr: string): boolean {
  const a = attr.toLowerCase();
  return !a.startsWith('on') && !BLOCKED_ATTRS.has(a);
}
/** Null when the value is refused. Only list-valued attributes are split; a single URL keeps its spaces. */
function safeAttr(attr: string, value: string): string | null {
  const a = attr.toLowerCase();
  if (!URL_ATTRS.has(a)) return value;
  const trimmed = value.trim();
  if (trimmed === '') return value;
  const parts = LIST_ATTRS.has(a) ? trimmed.split(/\s+/) : [trimmed];
  return parts.every((token) => SAFE_URL.test(token)) ? value : null;
}
function escAttr(v: string): string {
  return v.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// Tags a template may pick through slot-tag prop-as. No script, style, svg, iframe or raw img.
const SAFE_TAG = new Set([
  'a', 'b', 'blockquote', 'button', 'code', 'dd', 'div', 'dl', 'dt', 'em', 'h1', 'h2', 'h3', 'h4',
  'h5', 'h6', 'i', 'label', 'li', 'ol', 'p', 'section', 'small', 'span', 'strong', 'ul',
]);

const COMPONENT_NAME = /^[a-z][a-z0-9]*(?:-[a-z0-9]+)+$/;
const UNQUOTED_ATTR = "[^\\s\"'=<>`]+";
const ATTR_TOKEN = `\\s+[^\\s"'>/=]+(?:\\s*=\\s*(?:"[^"]*"|'[^']*'|${UNQUOTED_ATTR}))?`;
const MAX_DEPTH = 32;

export function createRenderer(config: RenderConfig) {
  const registry = new Map<string, string>();
  const cache = new Map<string, { html: string; bindAttrs: string[] }>();
  let names: string[] = [];
  let selfCloseRe: RegExp | null = null;

  function refresh() {
    registry.clear();
    cache.clear();
    for (const [n, source] of Object.entries(config.templates)) {
      if (!n.includes('-')) continue; // hyphenated means component
      if (!COMPONENT_NAME.test(n)) throw new Error(`Invalid component name: ${n}`);
      registry.set(n, source);
    }
    names = [...registry.keys()];
    // Quote-aware attributes, so a title="a > b" does not cut the match short.
    selfCloseRe = names.length ? new RegExp(`<(${names.join('|')})((?:${ATTR_TOKEN})*)\\s*/>`, 'g') : null;
  }

  function onMissing(component: string, path: string) {
    if (config.missing === 'ignore') return;
    const msg = `[render] unknown binding "${path}" in <${component}>`;
    if (config.missing === 'throw') throw new Error(msg);
    console.warn(msg);
  }

  function template(name: string): { html: string; bindAttrs: string[] } {
    const hit = cache.get(name);
    if (hit) return hit;
    const raw = registry.get(name);
    if (raw === undefined) throw new Error(`Component not found: <${name}>`);
    const html = config.stripComments === true ? stripHtmlComments(raw) : raw;
    const bindAttrs = [...new Set([...html.matchAll(/data-bind-([\w-]+)=/g)].map((m) => m[1]!))];
    const tpl = { html, bindAttrs };
    cache.set(name, tpl);
    return tpl;
  }

  // PASS 0: resolve config props (literal attributes a component was used with).
  function applyProps(html: string, props: Record<string, string>): string {
    const slot = html.match(/<slot-tag\b[^>]*?\bprop-as="([^"]*)"/);
    if (slot) {
      const wanted = String(props['as'] ?? slot[1] ?? 'span').toLowerCase();
      const tag = SAFE_TAG.has(wanted) ? wanted : 'span';
      html = html
        .replace(/<slot-tag\b/g, `<${tag}`)
        .replace(/<\/slot-tag>/g, `</${tag}>`)
        .replace(/\sprop-as="[^"]*"/g, '');
    }
    return html.replace(/\sprop-attr-([\w-]+)="([^"]*)"/g, (_m, attr: string, propName: string) => {
      const v = props[propName];
      if (v == null) return '';
      if (!attrAllowed(attr)) return '';
      if (v === '') return ` ${attr}`;
      const safe = safeAttr(attr, v);
      if (safe === null) return '';
      return ` ${attr}="${escAttr(safe)}"`;
    });
  }

  // HTML forbids self-closing custom elements, so write <t-input /> and get an open and close tag.
  // Script and style bodies are raw text: a literal <x-item /> in one is not a component.
  function expandSelfClosing(html: string): string {
    if (!selfCloseRe) return html;
    const rewrite = (s: string) => {
      selfCloseRe!.lastIndex = 0;
      return s.replace(selfCloseRe!, (_m, tag: string, attrs: string) => `<${tag}${attrs}></${tag}>`);
    };
    let out = '';
    let cursor = 0;
    for (const match of html.matchAll(RAW_TEXT_ELEMENT)) {
      out += rewrite(html.slice(cursor, match.index));
      out += match[0];
      cursor = match.index + match[0].length;
    }
    return out + rewrite(html.slice(cursor));
  }

  async function transform(
    rawTpl: string, data: unknown, props: Record<string, string>, name: string,
    bindAttrs: string[], chain: string[] = [],
  ): Promise<string> {
    const tpl = expandSelfClosing(rawTpl);
    const encoded = await attrsAreEncoded();
    const attrVal = (v: string) => (encoded ? decodeEntities(v) : v);
    const r = (p: string) => resolvePath(data, p);

    // PASS 1: text via data-field, literal text via prop-text, attributes via data-bind-<attr>.
    let rw = new HTMLRewriter()
      .on('[prop-text]', {
        element(el) {
          const propName = el.getAttribute('prop-text')!;
          el.removeAttribute('prop-text');
          const v = props[propName];
          if (v != null) el.setInnerContent(v);
        },
      })
      .on('[data-field]', {
        element(el) {
          const path = el.getAttribute('data-field')!;
          const res = r(path);
          if (!res.found) onMissing(name, path);
          el.setInnerContent(format(res.value));
        },
      });
    for (const attr of bindAttrs) {
      rw = rw.on(`[data-bind-${attr}]`, {
        element(el) {
          if (!attrAllowed(attr)) {
            el.removeAttribute(attr);
            return;
          }
          const path = el.getAttribute(`data-bind-${attr}`)!;
          const res = r(path);
          if (!res.found) onMissing(name, path);
          const v = safeAttr(attr, format(res.value));
          if (v === null || v === '') el.removeAttribute(attr); // refused or empty: no attribute
          else el.setAttribute(attr, v);
        },
      });
    }
    let html = await rw.transform(new Response(tpl)).text();

    // PASS 2: expand every known component tag.
    const jobs: Array<Promise<string>> = [];
    // Unguessable per-pass markers, so template text or data cannot pose as a slot.
    const nonce = crypto.randomUUID().replace(/-/g, '');
    const slotMarker = (i: number) => `<!--slot-${nonce}-${i}-->`;
    let rw2 = new HTMLRewriter();
    for (const comp of names) {
      rw2 = rw2.on(comp, {
        element(el) {
          const eachPath = el.getAttribute('each');
          const dataPath = el.getAttribute('data');
          const childProps: Record<string, string> = {};
          for (const [n, v] of el.attributes) {
            if (n !== undefined && v !== undefined && n !== 'each' && n !== 'data') childProps[n] = attrVal(String(v));
          }
          const idx = jobs.length;
          if (eachPath != null) {
            const eachRes = r(eachPath);
            if (!eachRes.found) onMissing(name, eachPath);
            const arr = eachRes.value;
            jobs.push(
              Array.isArray(arr)
                ? Promise.all(arr.map((d) => renderIn(comp, d, childProps, chain))).then((a) => a.join(''))
                : Promise.resolve(''),
            );
          } else {
            let slice = data;
            if (dataPath != null) {
              const dres = r(dataPath);
              if (!dres.found) onMissing(name, dataPath);
              slice = dres.value;
            }
            jobs.push(renderIn(comp, slice, childProps, chain));
          }
          el.replace(slotMarker(idx), { html: true });
        },
      });
    }
    html = await rw2.transform(new Response(html)).text();
    const parts = await Promise.all(jobs);
    // A function replacement, because child HTML may hold $& or $$ that a string would treat as patterns.
    parts.forEach((p, i) => {
      html = html.replace(slotMarker(i), () => p);
    });
    return html;
  }

  async function renderIn(
    name: string, data: unknown, props: Record<string, string>, parents: string[],
  ): Promise<string> {
    const chain = [...parents, name];
    if (chain.length > MAX_DEPTH) {
      throw new Error(`component cycle: ${chain.slice(-4).join(' > ')} (more than ${MAX_DEPTH} levels deep)`);
    }
    const { html: rawTpl, bindAttrs } = template(name);
    return transform(applyProps(rawTpl, props), data, props, name, bindAttrs, chain);
  }

  function render(name: string, data: unknown, props: Record<string, string> = {}): Promise<string> {
    return renderIn(name, data, props, []);
  }

  // Render an arbitrary HTML document, expanding any component tags in it.
  async function renderPage(html: string, data: unknown = {}): Promise<string> {
    const bindAttrs = [...new Set([...html.matchAll(/data-bind-([\w-]+)=/g)].map((m) => m[1]!))];
    return transform(html, data, {}, 'page', bindAttrs);
  }

  refresh();
  return { render, renderPage, refresh };
}
