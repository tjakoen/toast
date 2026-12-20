// Validate a room's scene file and check that every picture it names exists.
//   bun tools/validate-room.ts bakery
import { existsSync, readFileSync } from 'node:fs';
import { validateScene } from '../src/scene.ts';

const id = process.argv[2] ?? 'bakery';
const dir = new URL(`../public/rooms/${id}/`, import.meta.url).pathname;
const room = JSON.parse(readFileSync(`${dir}room.json`, 'utf8'));
const problems = validateScene(room);
const files: string[] = [...Object.values<string>(room.bg ?? {})];
for (const c of Object.values<{ src: string }>(room.clips ?? {})) files.push(c.src);
for (const l of room.wall ?? []) { if (l.src) files.push(l.src); for (const t of Object.values<string>(l.themes ?? {})) files.push(t); }
for (const p of room.floor ?? []) for (const part of p.parts ?? []) { if (part.src) files.push(part.src); if (part.ring) files.push(part.ring); }
for (const f of files) if (!existsSync(dir + f)) problems.push(`The scene names ${f} but it is not in public/rooms/${id}.`);
if (problems.length) { console.error(problems.map((p) => `  - ${p}`).join('\n')); process.exit(1); }
console.log(`${id}: the scene is sound and all ${files.length} pictures it names exist.`);
