// Do the engine and ffish agree? For every variant both know: games where, at every position, the engine's legal
// moves (go perft 1) must be ffish's, and the engine's move must be legal for ffish.
//   node agree.mjs ENGINE FFISH_JS [games per variant] [plies]
import { spawn } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const [exeArg, libArg, gamesArg = '3', pliesArg = '60', only] = process.argv.slice(2);
const exe = resolve(exeArg), lib = resolve(libArg);
const games = Number(gamesArg), plies = Number(pliesArg);
const Module = (await import(pathToFileURL(lib).href)).default;
const ffish = await Module({ wasmBinary: readFileSync(lib.replace(/\.js$/, '.wasm')), printErr: () => {} });

const engine = spawn(exe, [], { stdio: ['pipe', 'pipe', 'inherit'] });
let buf = '', waiting = null;
// Windows ends its lines with \r\n.
engine.stdout.on('data', d => { buf += String(d).replaceAll('\r', ''); waiting?.(); });
const send = s => engine.stdin.write(s + '\n');
/** Lines up to (and with) the first one that matches. */
const until = re => new Promise(ok => {
  const look = () => {
    const lines = buf.split('\n'), i = lines.findIndex(l => re.test(l));
    if (i < 0) return;
    buf = lines.slice(i + 1).join('\n'); waiting = null; ok(lines.slice(0, i + 1));
  };
  waiting = look; look();
});

send('uci');
const opts = await until(/^uciok/);
const engineVariants = new Set((opts.find(l => l.startsWith('option name UCI_Variant')) ?? '').split(' var ').slice(1).map(s => s.trim().split(' ')[0]));
const variants = [...engineVariants].filter(v => !only || only.split(',').includes(v));
// Two boards, one engine game (bughouse) or not a two-player board game for the engine's perft.
const SKIP = new Set(['bughouse', 'koedem', 'supply']);

let bad = 0, positions = 0;
const rnd = (() => { let x = 12345; return n => (x = (x * 1103515245 + 12345) % 2147483648) % n; })();
for (const v of variants) {
  if (SKIP.has(v)) continue;
  send(`setoption name UCI_Variant value ${v}`); send('ucinewgame');
  let problems = 0;
  for (let g = 0; g < games && problems < 3; g++) {
    const board = new ffish.Board(v);
    const start = board.fen(), moves = [];
    for (let p = 0; p < plies && !board.isGameOver(true) && problems < 3; p++) {
      const pos = `position fen ${start}${moves.length ? ' moves ' + moves.join(' ') : ''}`;
      send(pos); send('go perft 1');
      const out = await until(/^Nodes searched/);
      const theirs = new Set(out.filter(l => /^\S+: \d+$/.test(l)).map(l => l.split(':')[0]));
      const ours = new Set(board.legalMoves().split(' ').filter(Boolean));
      positions++;
      const onlyEngine = [...theirs].filter(m => !ours.has(m)), onlyFfish = [...ours].filter(m => !theirs.has(m));
      if (onlyEngine.length || onlyFfish.length) {
        problems++; bad++;
        console.log(`${v}: ${board.fen()}\n  engine only: ${onlyEngine.join(' ')}\n  ffish only: ${onlyFfish.join(' ')}`);
      }
      // Half the moves the engine's own choice, half random, so odd positions come up too.
      let move;
      if (rnd(2)) { send(pos); send('go nodes 3000'); move = (await until(/^bestmove/)).at(-1).split(' ')[1]; }
      else { const all = [...ours]; move = all[rnd(all.length)]; }
      if (!ours.has(move)) { problems++; bad++; console.log(`${v}: the engine plays ${move}, ffish refuses it, in ${board.fen()}`); break; }
      board.push(move); moves.push(move);
    }
    board.delete();
  }
  console.log(`${problems ? '✗' : '✓'} ${v}`);
}
send('quit');
console.log(`${variants.length} variants, ${positions} positions, ${bad} disagreements`);
process.exit(bad ? 1 : 0);
