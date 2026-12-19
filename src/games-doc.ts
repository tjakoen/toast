import { CATALOG, lineup, type Beyond, type GameSpec } from './games.ts';

const beyondText = (b: Beyond): string => {
  switch (b.kind) {
    case 'everyone': return 'Everyone plays at once, however many join.';
    case 'teams': return `Past a full table it splits into balanced teams of about ${b.size}.`;
    case 'two-teams': return 'Always two sides; a big room means two big teams.';
    case 'heats': return `Past a full table it runs in heats of up to ${b.size}, then a final.`;
    case 'spotlight': return `Past a full table, ${b.size} are in the spotlight each round and the rest are the audience.`;
    case 'scaled-roles': return `One hidden saboteur for every ${b.per} players.`;
  }
};

const control = (c: GameSpec['host'][number]): string => {
  if (c.kind === 'choice') return `${c.label}: ${c.options!.join(' / ')}`;
  if (c.kind === 'number') return `${c.label}: ${c.min} to ${c.max}, default ${c.default}`;
  return `${c.label}: on or off, default ${c.default ? 'on' : 'off'}`;
};

export function gamesDoc(): string {
  const out: string[] = [];
  out.push('# Games: who they are for and how they set up', '');
  out.push('This file is generated from [src/games.ts](../src/games.ts) by bun run games:doc. Edit the catalog, not this page; a test fails when they differ. Regenerate with bun run games:doc.', '');
  out.push('Most games are built for one table of up to 30 players. Past that, a game splits the room into teams or heats, spotlights a few players, or lets everyone answer at once. The host never has to arrange this by hand: the room turns a head count into a lineup.', '');
  out.push('| Game | Building | Status | Fewest | Best for | One table up to | Past a table |', '|---|---|---|---|---|---|---|');
  for (const g of CATALOG) {
    out.push(`| ${g.title} | ${g.building ?? 'not placed yet'} | ${g.status} | ${g.players.min} | ${g.players.ideal[0]} to ${g.players.ideal[1]} | ${g.players.soft} | ${beyondText(g.beyond)} |`);
  }
  out.push('', '## Lineups by head count', '', 'What each game does at four sample crowds.', '');
  out.push('| Game | 8 players | 30 players | 60 players | 150 players |', '|---|---|---|---|---|');
  for (const g of CATALOG) out.push(`| ${g.title} | ${[8, 30, 60, 150].map((n) => lineup(g.id, n).note).join(' | ')} |`);
  out.push('', '## Host setup controls', '');
  for (const g of CATALOG) {
    out.push(`### ${g.title}`, '');
    for (const c of g.host) out.push(`- ${control(c)}`);
    out.push('');
  }
  out.push('## Where it plays', '', 'A game is not a panel laid over the town. Picking it walks the room into the building, and the rules live on an object that belongs in that room.', '');
  out.push('| Game | The room | The board | While waiting | During the game |', '|---|---|---|---|---|');
  for (const g of CATALOG) out.push(`| ${g.title} | ${g.scene.interior} | ${g.scene.board} | ${g.scene.waiting} | ${g.scene.during} |`);
  out.push('');
  return out.join('\n');
}
