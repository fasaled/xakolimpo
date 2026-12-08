/** Parsing of the UCI text protocol spoken by Stockfish. */
import { MATE_SCORE } from '../core/review';

export interface Candidate {
  uci: string;
  /** Score from the side to move's point of view, in centipawns. Mates map to ±100000. */
  cp: number;
  depth: number;
}

/** Mate in n is better the sooner it comes; being mated is better the later it comes. */
export function mateToCp(mateIn: number): number {
  return mateIn > 0 ? MATE_SCORE - mateIn : -MATE_SCORE - mateIn;
}

export interface InfoLine {
  multipv: number;
  candidate: Candidate;
}

/** Parses an `info ... score ... pv ...` line. Returns null for lines without a scored PV. */
export function parseInfo(line: string): InfoLine | null {
  if (!line.startsWith('info ') || line.includes(' bound ') || /\b(lower|upper)bound\b/.test(line))
    return null;
  const tokens = line.split(/\s+/);
  let depth = 0;
  let multipv = 1;
  let cp: number | null = null;
  let move: string | null = null;
  for (let i = 1; i < tokens.length; i++) {
    const t = tokens[i];
    if (t === 'depth') depth = Number(tokens[++i]);
    else if (t === 'multipv') multipv = Number(tokens[++i]);
    else if (t === 'score') {
      const kind = tokens[++i];
      const value = Number(tokens[++i]);
      cp = kind === 'mate' ? mateToCp(value) : value;
    } else if (t === 'pv') {
      move = tokens[i + 1] ?? null;
      break;
    }
  }
  if (cp === null || move === null || !Number.isFinite(cp)) return null;
  return { multipv, candidate: { uci: move, cp, depth } };
}

export function parseBestMove(line: string): string | null {
  const m = /^bestmove\s+(\S+)/.exec(line);
  if (!m || m[1] === '(none)') return null;
  return m[1] ?? null;
}
