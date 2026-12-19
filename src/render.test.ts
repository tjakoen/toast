import { expect, test } from 'bun:test';
import { createRenderer, decodeEntities, stripHtmlComments } from './render.ts';

// Ported from batch/render/render.test.ts. BATCH reads x-list, x-item, x-link and x-badge from
// fixture files; a Worker has no files, so the same four templates live inline here.
const TEMPLATES = {
  'x-badge': `<span data-field="label">b</span>`,
  'x-item': `<li data-field="name"></li>`,
  'x-link': `<a data-bind-href="url">go</a>`,
  'x-list': `<div class="x-list"><x-item each="items"></x-item></div>`,
};
const r = createRenderer({ templates: TEMPLATES, missing: 'ignore' });

test('escapes hostile text', async () => {
  const out = await r.render('x-list', { items: [{ name: '<script>alert(1)</script>' }] });
  expect(out).toContain('&lt;script&gt;');
  expect(out).not.toContain('<script>alert');
});

test('drops javascript: scheme in a data-bound URL attribute', async () => {
  expect(await r.render('x-link', { url: 'javascript:alert(1)' })).not.toContain('javascript:');
});

test('keeps a safe URL in a data-bound attribute', async () => {
  expect(await r.render('x-link', { url: '/room/ABCD' })).toContain('href="/room/ABCD"');
});

test('child HTML with $ sequences splices verbatim', async () => {
  const out = await r.render('x-list', { items: [{ name: '$& $$ $1' }] });
  expect(out).toContain('$&amp; $$ $1');
});

test('strict mode catches a binding the data does not provide', async () => {
  const strict = createRenderer({ templates: TEMPLATES, missing: 'throw' });
  await expect(strict.render('x-badge', { lbel: 'typo' })).rejects.toThrow(/unknown binding "label"/);
});

test('a self-closing component tag expands', async () => {
  const inline = createRenderer({
    templates: { 'x-badge': TEMPLATES['x-badge'], 'x-page': `<div><x-badge /></div>` },
    missing: 'ignore',
  });
  const out = await inline.render('x-page', { label: 'hi' });
  expect(out).toContain('<span');
  expect(out).toContain('hi');
});

test('renderPage expands components inside a whole document', async () => {
  const out = await r.renderPage('<main><x-badge data="who"></x-badge></main>', { who: { label: 'Ana' } });
  expect(out).toContain('<main><span data-field="label">Ana</span></main>');
});

test('stripComments removes comments and spares script and style bodies', async () => {
  const source = [
    '<!-- this goes -->',
    '<script>const wrapped = "<!-- this stays -->"; if (a < b) {}</script>',
    '<span data-field="label">b</span>',
  ].join('\n');
  const stripped = createRenderer({ templates: { 'x-doc': source }, missing: 'ignore', stripComments: true });
  const out = await stripped.render('x-doc', { label: 'hi' });
  expect(out).not.toContain('this goes');
  expect(out).toContain('this stays');
  expect(out).toContain('if (a < b) {}');
});

test('the default leaves comments where they were', async () => {
  const plain = createRenderer({ templates: { 'x-doc': '<!-- kept -->\n<span data-field="label">b</span>' }, missing: 'ignore' });
  expect(await plain.render('x-doc', { label: 'hi' })).toContain('<!-- kept -->');
});

test('stripHtmlComments keeps whitespace and ends a comment at the first arrow', () => {
  expect(stripHtmlComments('<b>a</b> <!-- x --> <i>b</i>')).toBe('<b>a</b>  <i>b</i>');
  expect(stripHtmlComments('<!-- a --> keep <!-- c -->')).toBe(' keep ');
});

test('a component that includes itself throws a clear error naming it', async () => {
  const loop = createRenderer({ templates: { 'a-b': `<div><a-b></a-b></div>` }, missing: 'ignore' });
  await expect(loop.render('a-b', {})).rejects.toThrow(/component cycle.*a-b > a-b/);
});

test('bounded data-driven recursion still renders', async () => {
  const tree = createRenderer({
    templates: { 't-node': `<li data-field="name"></li><t-node each="kids"></t-node>` },
    missing: 'ignore',
  });
  const out = await tree.render('t-node', { name: 'a', kids: [{ name: 'b', kids: [{ name: 'c' }] }] });
  expect(out).toContain('>c<');
});

// Regression tests from the audit (artifacts/reviews/2026-12-19-m0-spike-audit.md).

test('decodeEntities decodes attribute text the way workerd hands it back', () => {
  expect(decodeEntities('Ada &amp; Bo &lt;3 &#39;x&#x27; &quot;y&quot;')).toBe(`Ada & Bo <3 'x' "y"`);
  expect(decodeEntities('&copy; 2026 &hellip; &eacute;')).toBe('© 2026 … é');
  expect(decodeEntities('a &unknown; b')).toBe('a &unknown; b');
});

test('a child prop text carrying an ampersand is escaped exactly once', async () => {
  const pair = createRenderer({
    templates: { 'p-child': `<span prop-text="label">x</span>`, 'p-wrap': `<p><p-child label="Ada &amp; Bo"></p-child></p>` },
    missing: 'ignore',
  });
  expect(await pair.render('p-wrap', {})).toContain('<span>Ada &amp; Bo</span>');
});

test('prop-attr-href goes through the URL guard', async () => {
  const link = createRenderer({
    templates: {
      'x-link': `<slot-tag prop-as="a" prop-attr-href="url">go</slot-tag>`,
      'x-wrap': `<x-link url="javascript:alert(1)"></x-link>`,
      'x-good': `<x-link url="/room/ABCD"></x-link>`,
    },
    missing: 'ignore',
  });
  const bad = await link.render('x-wrap', {});
  expect(bad).not.toContain('javascript:');
  expect(bad).not.toContain('href');
  expect(await link.render('x-good', {})).toContain('href="/room/ABCD"');
});

test('prop-as only picks a tag on the allowlist', async () => {
  const slot = createRenderer({ templates: { 'x-slot': `<slot-tag prop-as="as">go</slot-tag>` }, missing: 'ignore' });
  expect(await slot.render('x-slot', {}, { as: 'script' })).toBe('<span>go</span>');
  expect(await slot.render('x-slot', {}, { as: 'a' })).toBe('<a>go</a>');
  expect(await slot.render('x-slot', {}, { as: 'img onerror=x' })).toBe('<span>go</span>');
});

test('prop-attr refuses event handler attributes', async () => {
  const el = createRenderer({ templates: { 'x-btn': `<slot-tag prop-attr-onclick="go">b</slot-tag>` }, missing: 'ignore' });
  expect(await el.render('x-btn', {}, { go: 'alert(1)' })).not.toContain('onclick');
});

test('data-bind and prop-attr share one destination policy', async () => {
  const bad = createRenderer({
    templates: {
      'x-bind-on': `<button data-bind-onclick="go">b</button>`,
      'x-bind-doc': `<iframe data-bind-srcdoc="doc"></iframe>`,
      'x-prop-doc': `<slot-tag prop-attr-srcdoc="doc">b</slot-tag>`,
    },
    missing: 'ignore',
  });
  expect(await bad.render('x-bind-on', { go: 'alert(1)' })).not.toMatch(/\sonclick=/);
  expect(await bad.render('x-bind-doc', { doc: '<b>x</b>' })).not.toMatch(/\ssrcdoc=/);
  expect(await bad.render('x-prop-doc', {}, { doc: '<b>x</b>' })).not.toMatch(/\ssrcdoc=/);
});

test('a refused URL removes the attribute instead of leaving the template value', async () => {
  const link = createRenderer({ templates: { 'x-link': `<a href="/kept" data-bind-href="url">go</a>` }, missing: 'ignore' });
  const out = await link.render('x-link', { url: 'javascript:alert(1)' });
  expect(out).not.toContain('javascript:');
  expect(out).not.toMatch(/\shref=/);
});

test('every URL in a list-valued attribute is checked', async () => {
  const ping = createRenderer({ templates: { 'x-a': `<a data-bind-ping="urls">go</a>` }, missing: 'ignore' });
  expect(await ping.render('x-a', { urls: '/ok javascript:alert(1)' })).not.toMatch(/\sping=/);
  expect(await ping.render('x-a', { urls: '/ok /also' })).toContain('ping="/ok /also"');
});

test('a single URL with a space is not split', async () => {
  const link = createRenderer({ templates: { 'x-a': `<a data-bind-href="url">go</a>` }, missing: 'ignore' });
  expect(await link.render('x-a', { url: '/room/Team Toast' })).toContain('href="/room/Team Toast"');
});

test('a component tag inside a script body is left alone', async () => {
  const page = createRenderer({
    templates: {
      'x-item': `<li data-field="name"></li>`,
      'x-page': `<script>const tpl = "<x-item />";</script><ul><x-item data="who"></x-item></ul>`,
    },
    missing: 'ignore',
  });
  const out = await page.render('x-page', { who: { name: 'Ana' } });
  expect(out).toContain('const tpl = "<x-item />";');
  expect(out).toContain('<li data-field="name">Ana</li>');
});

test('a literal slot comment in a template is not mistaken for a placeholder', async () => {
  const tpl = createRenderer({
    templates: {
      'x-item': `<li data-field="name"></li>`,
      'x-list': `<div><!--slot:0--><x-item each="items"></x-item></div>`,
    },
    missing: 'ignore',
  });
  const out = await tpl.render('x-list', { items: [{ name: 'Ana' }] });
  expect(out).toContain('<!--slot:0-->');
  expect(out.indexOf('<!--slot:0-->')).toBeLessThan(out.indexOf('<li'));
});

test('a self-closing component with a quoted > keeps its sibling', async () => {
  const page = createRenderer({
    templates: { 'x-badge': `<b data-field="label"></b>`, 'x-page': `<div><x-badge label="a > b" />after</div>` },
    missing: 'ignore',
  });
  const out = await page.render('x-page', { label: 'hi' });
  expect(out).toContain('after');
  expect(out).toContain('<b data-field="label">hi</b>');
});

test('strict mode reports a missing data scope on a component tag', async () => {
  const strict = createRenderer({
    templates: { 'x-item': `<li data-field="name"></li>`, 'x-list': `<div><x-item data="missing" /></div>` },
    missing: 'throw',
  });
  await expect(strict.render('x-list', {})).rejects.toThrow(/unknown binding "missing"/);
});

test('an invalid component name is refused when the renderer is created', () => {
  expect(() => createRenderer({ templates: { 'x-a(b': '<b>x</b>' }, missing: 'ignore' })).toThrow(/Invalid component name/);
});
