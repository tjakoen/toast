// MILL content packs: Markdown files in content/packs become one checked-in TypeScript data module.
//   bun run packs:build   regenerate src/packs.generated.ts
//   bun run packs:check   fail when the generated module is out of date (CI and tests)
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('..', import.meta.url).pathname;
const DIR = join(ROOT, 'content', 'packs');
const OUT = join(ROOT, 'src', 'packs.generated.ts');
const GAMES = ['hot-takes', 'trivia', 'estimate-it', 'category-clash', 'stack-trace'] as const;
type PackGame = (typeof GAMES)[number];

interface RawItem { id: string; lines: string[]; options: { text: string; correct: boolean }[] }
interface RawClue { id: string; value: number; text: string; answer: string; accept: string[] }
interface RawCategory { title: string; clues: RawClue[] }
interface RawPack {
  file: string;
  game: PackGame;
  id: string;
  title: string;
  items: RawItem[];
  categories?: RawCategory[];
}

function slug(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'category';
}

function parseCategoryClash(file: string, meta: Record<string, string>, lines: string[], end: number): RawPack {
  const categories: RawCategory[] = [];
  let category: RawCategory | null = null;
  let clue: { value: number; lines: string[] } | null = null;
  const finishClue = () => {
    if (!clue) return;
    if (!category) throw new Error(`${file}: clue ${clue.value} has no category.`);
    if (clue.lines.length !== 2 || !clue.lines[1]!.startsWith('=')) {
      throw new Error(`${file}: clue ${clue.value} in "${category.title}" needs one question and "= answer".`);
    }
    const answerParts = clue.lines[1]!.slice(1).split('|').map((s) => s.trim()).filter(Boolean);
    if (answerParts.length === 0) throw new Error(`${file}: clue ${clue.value} in "${category.title}" has an empty answer.`);
    const id = `${slug(category.title)}-${clue.value}`;
    if (category.clues.some((c) => c.value === clue!.value)) throw new Error(`${file}: duplicate value ${clue.value} in "${category.title}".`);
    category.clues.push({ id, value: clue.value, text: clue.lines[0]!.trim(), answer: answerParts[0]!, accept: answerParts });
    clue = null;
  };
  for (let i = end + 1; i < lines.length; i++) {
    const raw = lines[i]!.trimEnd();
    const line = raw.trim();
    if (!line) continue;
    const cat = /^##\s+(.+?)\s*$/.exec(raw);
    if (cat) {
      finishClue();
      const title = cat[1]!.trim();
      if (!title) throw new Error(`${file}:${i + 1}: a category needs a title.`);
      if (categories.some((c) => c.title.toLowerCase() === title.toLowerCase())) throw new Error(`${file}: duplicate category "${title}".`);
      category = { title, clues: [] };
      categories.push(category);
      continue;
    }
    const val = /^###\s+(\d+)\s*$/.exec(raw);
    if (val) {
      if (!category) throw new Error(`${file}:${i + 1}: a clue needs a category above it.`);
      finishClue();
      const value = Number(val[1]);
      if (!Number.isInteger(value) || value <= 0) throw new Error(`${file}:${i + 1}: a clue value must be a positive number.`);
      clue = { value, lines: [] };
      continue;
    }
    if (!clue) throw new Error(`${file}:${i + 1}: text before the first ### value clue.`);
    if (/^-\s+\[[ xX]\]/.test(line)) throw new Error(`${file}:${i + 1}: category clues use "= answer", not checkboxes.`);
    clue.lines.push(line);
  }
  finishClue();
  if (categories.length < 3) throw new Error(`${file}: a Category Clash board needs at least three categories.`);
  for (const c of categories) if (c.clues.length < 2) throw new Error(`${file}: category "${c.title}" needs at least two clues.`);
  const total = categories.reduce((n, c) => n + c.clues.length, 0);
  if (total < 6) throw new Error(`${file}: a Category Clash board needs at least six clues.`);
  return { file, game: 'category-clash', id: meta.id!, title: meta.title!, items: [], categories };
}

function parsePack(file: string): RawPack {
  const lines = readFileSync(join(DIR, file), 'utf8').replace(/\r\n/g, '\n').split('\n');
  if (lines[0] !== '---') throw new Error(`${file}: the pack must start with a front matter block.`);
  const end = lines.indexOf('---', 1);
  if (end < 0) throw new Error(`${file}: the front matter block never closes.`);
  const meta: Record<string, string> = {};
  for (const line of lines.slice(1, end)) {
    const m = /^([a-z-]+):\s*(.+)$/.exec(line);
    if (!m) throw new Error(`${file}: bad front matter line "${line}".`);
    meta[m[1]!] = m[2]!.trim();
  }
  for (const key of ['game', 'id', 'title']) if (!meta[key]) throw new Error(`${file}: front matter is missing ${key}.`);
  if (!(GAMES as readonly string[]).includes(meta.game!)) throw new Error(`${file}: unknown game "${meta.game}".`);
  if (!/^[a-z0-9-]+$/.test(meta.id!) || !/^[a-z0-9-]+$/.test(meta.game!)) throw new Error(`${file}: id and game must be lowercase kebab-case.`);
  if (meta.game === 'category-clash') return parseCategoryClash(file, meta, lines, end);
  const items: RawItem[] = [];
  let cur: RawItem | null = null;
  for (let i = end + 1; i < lines.length; i++) {
    const line = lines[i]!.trimEnd();
    if (!line.trim()) continue;
    const heading = /^##\s+([a-z0-9-]+)\s*$/.exec(line);
    if (heading) {
      cur = { id: heading[1]!, lines: [], options: [] };
      items.push(cur);
      continue;
    }
    if (!cur) throw new Error(`${file}:${i + 1}: text before the first ## item heading.`);
    const opt = /^-\s+\[([ xX])\]\s+(.+)$/.exec(line);
    if (opt) { cur.options.push({ text: opt[2]!.trim(), correct: opt[1]!.toLowerCase() === 'x' }); continue; }
    cur.lines.push(meta.game === 'stack-trace' ? line.trimEnd() : line.trim());
  }
  const ids = new Set<string>();
  for (const item of items) {
    if (ids.has(item.id)) throw new Error(`${file}: duplicate id "${item.id}".`);
    ids.add(item.id);
    if (!item.lines.length) throw new Error(`${file}: item "${item.id}" has no text.`);
    if (meta.game === 'trivia' || meta.game === 'stack-trace') {
      if (item.options.length !== 4) throw new Error(`${file}: ${meta.game} item "${item.id}" needs exactly four options.`);
      if (item.options.filter((o) => o.correct).length !== 1) throw new Error(`${file}: ${meta.game} item "${item.id}" needs exactly one [x] option.`);
      if (item.options.some((o) => !o.text)) throw new Error(`${file}: ${meta.game} item "${item.id}" has an empty option.`);
      if (meta.game === 'trivia' && item.lines.length !== 1) throw new Error(`${file}: trivia item "${item.id}" needs one question line.`);
      if (meta.game === 'stack-trace' && item.lines.length < 2) throw new Error(`${file}: stack-trace item "${item.id}" needs a prompt line and an error snippet.`);
    } else if (meta.game === 'estimate-it') {
      if (item.options.length) throw new Error(`${file}: estimate item "${item.id}" uses =, not checkboxes.`);
      if (item.lines.length !== 2 || !item.lines[1]!.startsWith('=')) throw new Error(`${file}: estimate item "${item.id}" needs a question and "= number unit".`);
      const answer = /^=\s*(-?\d+(?:\.\d+)?)\s*(.*)$/.exec(item.lines[1]!);
      if (!answer) throw new Error(`${file}: estimate item "${item.id}" has a bad answer line.`);
    } else {
      if (item.options.length) throw new Error(`${file}: hot-takes item "${item.id}" must not carry options.`);
      if (item.lines.length !== 1) throw new Error(`${file}: hot-takes item "${item.id}" needs one take line.`);
    }
  }
  if (!items.length) throw new Error(`${file}: a pack needs at least one item.`);
  return { file, game: meta.game as PackGame, id: meta.id!, title: meta.title!, items };
}

function stackTraceCode(lines: string[]): string {
  let code = lines.slice(1);
  if (code[0]?.trim().startsWith('```')) code = code.slice(1);
  if (code[code.length - 1]?.trim() === '```') code = code.slice(0, -1);
  return code.join('\n').trim();
}

export function buildPacks(): string {
  const files = readdirSync(DIR).filter((f) => f.endsWith('.md')).sort();
  const packs = files.map(parsePack);
  const games: Record<PackGame, RawPack[]> = { 'hot-takes': [], trivia: [], 'estimate-it': [], 'category-clash': [], 'stack-trace': [] };
  for (const p of packs) {
    const ref = `${p.game}/${p.id}`;
    if (packs.filter((q) => `${q.game}/${q.id}` === ref).length > 1) throw new Error(`Two packs share ${ref}.`);
    games[p.game]!.push(p);
  }
  const first = (id: string) => id === 'classic' || id === 'team-classics' ? 0 : 1;
  for (const list of Object.values(games)) list.sort((a, b) => first(a.id) - first(b.id) || a.title.localeCompare(b.title));
  const ts = (v: unknown) => `'${String(v).replace(/\\/g, '\\\\').replace(/'/g, "\\'").replace(/\n/g, '\\n').replace(/\r/g, '')}'`;
  const blocks: string[] = [];
  blocks.push('// Generated by bun run packs:build from content/packs/*.md. Do not edit by hand.');
  blocks.push('');
  for (const game of GAMES) {
    blocks.push(`export const ${game.replace(/-/g, '_').toUpperCase()}_PACKS = [`);
    for (const p of games[game]!) {
      blocks.push('  {');
      blocks.push(`    id: ${ts(p.id)}, title: ${ts(p.title)},`);
      if (game === 'category-clash') {
        blocks.push('    categories: [');
        for (const c of p.categories!) {
          blocks.push(`      { title: ${ts(c.title)}, clues: [`);
          for (const clue of c.clues) blocks.push(`        { id: ${ts(clue.id)}, value: ${clue.value}, text: ${ts(clue.text)}, answer: ${ts(clue.answer)}, accept: [${clue.accept.map(ts).join(', ')}] },`);
          blocks.push('      ] },');
        }
        blocks.push('    ],');
      } else {
        blocks.push('    items: [');
        for (const item of p.items) {
          if (game === 'trivia') {
            const answer = item.options.findIndex((o) => o.correct);
            blocks.push(`      { id: ${ts(item.id)}, text: ${ts(item.lines[0]!)}, options: [${item.options.map((o) => ts(o.text)).join(', ')}], answer: ${answer} },`);
          } else if (game === 'estimate-it') {
            const m = /^=\s*(-?\d+(?:\.\d+)?)\s*(.*)$/.exec(item.lines[1]!)!;
            const answer = Number(m[1]);
            const unit = m[2]!.trim();
            blocks.push(unit
              ? `      { id: ${ts(item.id)}, text: ${ts(item.lines[0]!)}, answer: ${answer}, unit: ${ts(unit)} },`
              : `      { id: ${ts(item.id)}, text: ${ts(item.lines[0]!)}, answer: ${answer} },`);
          } else if (game === 'stack-trace') {
            const answer = item.options.findIndex((o) => o.correct);
            blocks.push(`      { id: ${ts(item.id)}, prompt: ${ts(item.lines[0]!.trim())}, code: ${ts(stackTraceCode(item.lines))}, options: [${item.options.map((o) => ts(o.text)).join(', ')}], answer: ${answer} },`);
          } else {
            blocks.push(`      { id: ${ts(item.id)}, text: ${ts(item.lines[0]!)} },`);
          }
        }
        blocks.push('    ],');
      }
      blocks.push('  },');
    }
    blocks.push('] as const;');
    blocks.push('');
  }
  return blocks.join('\n');
}

if (import.meta.main) {
  const out = buildPacks();
  if (process.argv.includes('--check')) {
    const current = existsSync(OUT) ? readFileSync(OUT, 'utf8') : '';
    if (current !== out) {
      console.error('src/packs.generated.ts is out of date. Run bun run packs:build.');
      process.exit(1);
    }
    console.log('packs ok');
  } else {
    writeFileSync(OUT, out);
    console.log('wrote src/packs.generated.ts');
  }
}
