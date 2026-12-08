import type { MessageKey } from '../core/i18n';
import type { MoveRecord } from '../core/types';

type Translate = (key: MessageKey, params?: Record<string, string | number>) => string;

/** A move in words, for screen readers: "Black: knight from g8 to f6, check". */
export function describeMove(move: MoveRecord, t: Translate): string {
  const side = t(move.color === 'w' ? 'color.w' : 'color.b');
  const name = (piece: string) => t(`piece.${piece}` as MessageKey).toLocaleLowerCase();
  let text: string;
  if (move.castle) {
    text = t(move.castle.rookFrom[0] === 'h' ? 'announce.castleKing' : 'announce.castleQueen', { side });
  } else if (move.captured) {
    const on = move.captureSquare ?? move.to;
    text = t('announce.capture', {
      side,
      piece: name(move.piece),
      from: move.from,
      captured: name(move.captured),
      to: on,
    });
  } else {
    text = t('announce.move', { side, piece: name(move.piece), from: move.from, to: move.to });
  }
  if (move.promotion) text = t('announce.promotion', { text, piece: name(move.promotion) });
  if (move.givesCheck) text = t('announce.check', { text });
  return text;
}
