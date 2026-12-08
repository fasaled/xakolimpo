import { calibrationMatch } from './match';

// The anchor: Stockfish's weakest calibrated setting, at the think time of level 6.
calibrationMatch({ level: 6 }, { anchorElo: 1320, movetime: 600 });
