// Writes docs/games.md from src/games.ts, so the document and the code cannot drift apart.
//   bun run games:doc
import { writeFileSync } from 'node:fs';
import { gamesDoc } from '../src/games-doc.ts';
writeFileSync(new URL('../docs/games.md', import.meta.url), gamesDoc());
console.log('wrote docs/games.md');
