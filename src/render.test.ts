import { expect, test } from 'bun:test';
import { createRenderer, stripHtmlComments } from './render.ts';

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
