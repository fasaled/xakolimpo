/**
 * The sky by the clock (PLAN.md §7, v1.6): sunrise and sunset for where the player probably is, and
 * where the sun or the moon stands at a given moment. No location is asked for: the browser's time
 * zone names a city, close enough for the sky of an illustration.
 */

/** Latitude and longitude (degrees, east positive) of the city that names each common time zone. */
const ZONES: Record<string, readonly [number, number]> = {
  'Europe/Madrid': [40.4, -3.7],
  'Atlantic/Canary': [28.1, -15.4],
  'Africa/Ceuta': [35.9, -5.3],
  'Europe/Lisbon': [38.7, -9.1],
  'Europe/London': [51.5, -0.1],
  'Europe/Dublin': [53.3, -6.3],
  'Europe/Paris': [48.9, 2.4],
  'Europe/Brussels': [50.8, 4.4],
  'Europe/Amsterdam': [52.4, 4.9],
  'Europe/Berlin': [52.5, 13.4],
  'Europe/Zurich': [47.4, 8.5],
  'Europe/Vienna': [48.2, 16.4],
  'Europe/Rome': [41.9, 12.5],
  'Europe/Athens': [38, 23.7],
  'Europe/Warsaw': [52.2, 21],
  'Europe/Stockholm': [59.3, 18.1],
  'Europe/Oslo': [59.9, 10.8],
  'Europe/Helsinki': [60.2, 24.9],
  'Europe/Moscow': [55.8, 37.6],
  'America/New_York': [40.7, -74],
  'America/Toronto': [43.7, -79.4],
  'America/Chicago': [41.9, -87.6],
  'America/Denver': [39.7, -105],
  'America/Phoenix': [33.4, -112.1],
  'America/Los_Angeles': [34.1, -118.2],
  'America/Vancouver': [49.3, -123.1],
  'America/Mexico_City': [19.4, -99.1],
  'America/Guatemala': [14.6, -90.5],
  'America/El_Salvador': [13.7, -89.2],
  'America/Tegucigalpa': [14.1, -87.2],
  'America/Managua': [12.1, -86.3],
  'America/Costa_Rica': [9.9, -84.1],
  'America/Panama': [9, -79.5],
  'America/Havana': [23.1, -82.4],
  'America/Santo_Domingo': [18.5, -69.9],
  'America/Puerto_Rico': [18.5, -66.1],
  'America/Caracas': [10.5, -66.9],
  'America/Bogota': [4.7, -74.1],
  'America/Guayaquil': [-2.2, -79.9],
  'America/Lima': [-12, -77],
  'America/La_Paz': [-16.5, -68.1],
  'America/Santiago': [-33.4, -70.7],
  'America/Asuncion': [-25.3, -57.6],
  'America/Montevideo': [-34.9, -56.2],
  'America/Argentina/Buenos_Aires': [-34.6, -58.4],
  'America/Sao_Paulo': [-23.6, -46.6],
  'Africa/Casablanca': [33.6, -7.6],
  'Africa/Lagos': [6.5, 3.4],
  'Africa/Cairo': [30, 31.2],
  'Africa/Johannesburg': [-26.2, 28],
  'Asia/Kolkata': [22.6, 88.4],
  'Asia/Singapore': [1.3, 103.8],
  'Asia/Shanghai': [31.2, 121.5],
  'Asia/Tokyo': [35.7, 139.7],
  'Australia/Perth': [-31.9, 115.9],
  'Australia/Sydney': [-33.9, 151.2],
  'Australia/Melbourne': [-37.8, 145],
  'Pacific/Auckland': [-36.8, 174.8],
};

export interface Place {
  lat: number;
  lon: number;
}

/**
 * Where the player probably is: the city of their time zone, or else a mid latitude on the
 * meridian of their clock (`offset`: minutes east of UTC).
 */
export function placeFor(zone: string | undefined, offset: number): Place {
  const known = zone ? ZONES[zone] : undefined;
  if (known) return { lat: known[0], lon: known[1] };
  return { lat: 40, lon: offset / 4 };
}

/** Sunrise and sunset in minutes after local midnight; null when the sun never sets or never rises. */
export type SunTimes =
  { kind: 'normal'; rise: number; set: number } | { kind: 'polarDay' } | { kind: 'polarNight' };

const RAD = Math.PI / 180;

/**
 * NOAA's low-precision solar position, good to a few minutes. `day`: day of the year from 1;
 * `offset`: the clock's minutes east of UTC on that day.
 */
export function sunTimes(day: number, place: Place, offset: number): SunTimes {
  const g = ((2 * Math.PI) / 365) * (day - 1);
  const eqTime =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(g) -
      0.032077 * Math.sin(g) -
      0.014615 * Math.cos(2 * g) -
      0.040849 * Math.sin(2 * g));
  const decl =
    0.006918 -
    0.399912 * Math.cos(g) +
    0.070257 * Math.sin(g) -
    0.006758 * Math.cos(2 * g) +
    0.000907 * Math.sin(2 * g) -
    0.002697 * Math.cos(3 * g) +
    0.00148 * Math.sin(3 * g);
  const lat = place.lat * RAD;
  // The sun's centre 0.833° below the horizon: refraction and the half-disc.
  const cosH = Math.cos(90.833 * RAD) / (Math.cos(lat) * Math.cos(decl)) - Math.tan(lat) * Math.tan(decl);
  if (cosH < -1) return { kind: 'polarDay' };
  if (cosH > 1) return { kind: 'polarNight' };
  const h = Math.acos(cosH) / RAD;
  const noon = 720 - 4 * place.lon - eqTime + offset;
  return { kind: 'normal', rise: noon - 4 * h, set: noon + 4 * h };
}

/** Minutes either side of sunrise and sunset when the sky glows. */
export const TWILIGHT_MIN = 40;

/** The sky at one moment. */
export interface Sky {
  /** Between sunrise and sunset: the interface is light and the sun is up. */
  day: boolean;
  /** How far the sun (by day) or the moon (by night) has travelled across the sky, 0 to 1. */
  progress: number;
  /** Sunrise or sunset colours, 0 to 1: strongest at the moment itself. */
  glow: number;
}

/** The sky `minute` minutes after local midnight, given that day's sun times. */
export function skyAt(minute: number, times: SunTimes): Sky {
  if (times.kind === 'polarDay') return { day: true, progress: minute / 1440, glow: 0 };
  if (times.kind === 'polarNight') return { day: false, progress: minute / 1440, glow: 0 };
  const { rise, set } = times;
  const away = (t: number) => {
    const d = Math.abs(minute - t) % 1440;
    return Math.min(d, 1440 - d);
  };
  const glow = Math.max(0, 1 - Math.min(away(rise), away(set)) / TWILIGHT_MIN);
  if (minute >= rise && minute < set) return { day: true, progress: (minute - rise) / (set - rise), glow };
  const night = 1440 - (set - rise);
  const since = (((minute - set) % 1440) + 1440) % 1440;
  return { day: false, progress: Math.min(1, since / night), glow };
}

/** The sky now, where the browser's clock and time zone say the player is. */
export function skyNow(date: Date, zone: string | undefined): Sky {
  const offset = -date.getTimezoneOffset();
  const start = Date.UTC(date.getFullYear(), 0, 1);
  const today = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  const day = Math.round((today - start) / 86_400_000) + 1;
  const times = sunTimes(day, placeFor(zone, offset), offset);
  return skyAt(date.getHours() * 60 + date.getMinutes() + date.getSeconds() / 60, times);
}

/**
 * A point on the sky's arc, from its left foot (progress 0) over to its right foot (1): centred on
 * `cx`, `rx` either side, its feet on `base` and its top `ry` above. `lift` < 1 makes it rise
 * steeply and run flatter overhead, so the body soon clears the hills of a drawing.
 */
export function arcPoint(
  progress: number,
  arc: { cx: number; rx: number; base: number; ry: number; lift?: number },
): { x: number; y: number } {
  const a = Math.PI * Math.min(1, Math.max(0, progress));
  return { x: arc.cx - arc.rx * Math.cos(a), y: arc.base - arc.ry * Math.sin(a) ** (arc.lift ?? 1) };
}
