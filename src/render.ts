// The BATCH composition engine, ported to Workers. Ported from batch/render/render.ts.
//
// What changed from BATCH, and nothing else: no node:fs directory walk and no Bun.file read.
// Templates arrive as bundled strings in `templates`, because a Worker has no filesystem and
// HTMLRewriter is built in. The two passes, the binding vocabulary and the safety guards are
// BATCH's, so this file can go back upstream as the Workers entry point (docs/overview.md).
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
function safeAttr(attr: string, value: string): string {
  if (!URL_ATTRS.has(attr.toLowerCase())) return value;
  const trimmed = value.trim();
  if (trimmed === '' || SAFE_URL.test(trimmed)) return value;
  return '';
}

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
      if (n.includes('-')) registry.set(n, source); // hyphenated means component
    }
    names = [...registry.keys()];
    selfCloseRe = names.length ? new RegExp(`<(${names.join('|')})((?:\\s[^>]*?)?)\\s*/>`, 'g') : null;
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
      const tag = (props['as'] ?? slot[1] ?? 'span').replace(/[^a-zA-Z0-9-]/g, '');
      html = html
        .replace(/<slot-tag\b/g, `<${tag}`)
        .replace(/<\/slot-tag>/g, `</${tag}>`)
        .replace(/\sprop-as="[^"]*"/g, '');
    }
    return html.replace(/\sprop-attr-([\w-]+)="([^"]*)"/g, (_m, attr: string, propName: string) => {
      const v = props[propName];
      if (v == null) return '';
      if (v === '') return ` ${attr}`;
      return ` ${attr}="${v.replace(/"/g, '&quot;')}"`;
    });
  }

  // HTML forbids self-closing custom elements, so write <t-input /> and get an open and close tag.
  function expandSelfClosing(html: string): string {
    if (!selfCloseRe) return html;
    selfCloseRe.lastIndex = 0;
    return html.replace(selfCloseRe, (_m, tag: string, attrs: string) => `<${tag}${attrs}></${tag}>`);
  }

  async function transform(
    rawTpl: string, data: unknown, props: Record<string, string>, name: string,
    bindAttrs: string[], chain: string[] = [],
  ): Promise<string> {
    const tpl = expandSelfClosing(rawTpl);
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
          const path = el.getAttribute(`data-bind-${attr}`)!;
          const res = r(path);
          if (!res.found) onMissing(name, path);
          const v = safeAttr(attr, format(res.value));
          if (v !== '') el.setAttribute(attr, v); // empty means no inert hx-post=""
        },
      });
    }
    let html = await rw.transform(new Response(tpl)).text();

    // PASS 2: expand every known component tag.
    const jobs: Array<Promise<string>> = [];
    let rw2 = new HTMLRewriter();
    for (const comp of names) {
      rw2 = rw2.on(comp, {
        element(el) {
          const eachPath = el.getAttribute('each');
          const dataPath = el.getAttribute('data');
          const childProps: Record<string, string> = {};
          for (const [n, v] of el.attributes) {
            if (n !== undefined && v !== undefined && n !== 'each' && n !== 'data') childProps[n] = v;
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
            const slice = dataPath != null ? r(dataPath).value : data;
            jobs.push(renderIn(comp, slice, childProps, chain));
          }
          el.replace(`<!--slot:${idx}-->`, { html: true });
        },
      });
    }
    html = await rw2.transform(new Response(html)).text();
    const parts = await Promise.all(jobs);
    // A function replacement, because child HTML may hold $& or $$ that a string would treat as patterns.
    parts.forEach((p, i) => {
      html = html.replace(`<!--slot:${i}-->`, () => p);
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
