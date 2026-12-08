import type { MessageKey } from '../core/i18n';
import type { Reason } from '../core/review';
import type { PieceType } from '../core/types';

type Translate = (key: MessageKey, params?: Record<string, string | number>) => string;

/** A review reason in words: "Leaves the knight undefended, and exf5 takes it." */
export function explain(reason: Reason, t: Translate): string {
  const the = (piece: PieceType) => t(`pieceThe.${piece}` as MessageKey);
  switch (reason.kind) {
    case 'missedMate':
      return t('review.why.missedMate', { n: reason.n, best: reason.best });
    case 'allowsMate':
      return reason.n <= 1 ? t('review.why.allowsMate1') : t('review.why.allowsMate', { n: reason.n });
    case 'hangs':
      return reason.undefended
        ? t('review.why.hangs', { piece: the(reason.piece), reply: reason.reply })
        : t('review.why.wins', { piece: the(reason.piece), reply: reason.reply });
    case 'fork':
      return t('review.why.fork', {
        piece: t(`piece.${reason.piece}` as MessageKey).toLocaleLowerCase(),
        reply: reason.reply,
      });
    case 'missedCapture':
      return t('review.why.missedCapture', { best: reason.best, piece: the(reason.piece) });
    case 'better':
      return t('review.why.better', { best: reason.best });
  }
}
