// Pure logic: weather + speed -> wind chill on the bike -> which of Lolo's clothes to wear. No DOM, no Three.

export type BikeId = 'pulsar' | 'custom' | 'harley' | 'adventure' | 'enduro';
export type Jacket = 'marron' | 'moto-forro' | 'moto' | 'rompevientos' | 'camisa' | 'remera' | 'brasil';
export type Pants = 'jean-negro' | 'jean-celeste' | 'bermudas' | 'short-futbol';
export type Shoes = 'championes' | 'timberland' | 'chancletas';

export interface Weather {
  temp: number;      // °C
  wind: number;      // km/h
  gusts: number;     // km/h
  rainNow: boolean;
  rainProb: number;  // % max in the next 4 h
  code: number;      // WMO weather code
}

export interface Outfit { jacket: Jacket; pants: Pants; shoes: Shoes; gloves: boolean; rainSuit: boolean }

export interface Advice {
  feels: number;     // °C felt on the bike
  level: string;
  outfit: Outfit;
  alerts: string[];
}

export const BIKES: Record<BikeId, string> = {
  pulsar: 'Pulsar NS125 FI',
  custom: 'Custom',
  harley: 'Harley',
  adventure: 'Adventure',
  enduro: 'Enduro',
};

export const LABELS: Record<Jacket | Pants | Shoes, string> = {
  'marron': 'campera marrón bien abrigada',
  'moto-forro': 'campera negra de moto con forro',
  'moto': 'campera negra de moto (sin forro)',
  'rompevientos': 'rompevientos retro azul y blanco',
  'camisa': 'camisa finita abierta (skater) + remera blanca',
  'remera': 'remera manga corta',
  'brasil': 'camiseta de Brasil 2006, bien ancha',
  'short-futbol': 'short de fútbol cortito',
  'chancletas': 'chancletas',
  'jean-negro': 'jean negro ancho',
  'jean-celeste': 'jean celeste',
  'bermudas': 'bermudas',
  'championes': 'championes deportivos',
  'timberland': 'botas Timberland negras',
};

const STORM = new Set([95, 96, 99]);
const HEAVY_RAIN = new Set([63, 65, 81, 82, 95, 96, 99]);

/** Same formula as the portfolio's moto console (assets/js/main.js): wind chill below 10 °C, linear cooling up to 28 °C. */
export function feelsOnBike(temp: number, wind: number, speed: number): number {
  const v = wind + speed;
  if (temp <= 10) {
    const e = Math.max(v, 4.8) ** 0.16;
    return +(13.12 + 0.6215 * temp - 11.37 * e + 0.3965 * temp * e).toFixed(1);
  }
  if (temp <= 28) return +(temp - (v / 100) * 8 * ((28 - temp) / 28)).toFixed(1);
  return +(temp - 1).toFixed(1);
}

export function level(s: number): string {
  if (s < 0) return 'MUY FRÍO';
  if (s < 8) return 'FRÍO';
  if (s < 15) return 'FRESCO';
  if (s < 22) return 'TEMPLADO';
  if (s < 28) return 'CÁLIDO';
  return 'MUCHO CALOR';
}

// Thresholds are a first guess: validate with Lolo's real rides (backlog #3).
export function pickOutfit(feels: number, rainy: boolean): Outfit {
  let jacket: Jacket = feels < 8 ? 'marron' : feels < 14 ? 'moto-forro' : feels < 19 ? 'moto'
    : feels < 23 ? 'rompevientos' : feels < 27 ? 'camisa' : 'remera'; // remera solo con calor de verdad
  let pants: Pants = feels < 18 ? 'jean-negro' : feels < 25 ? 'jean-celeste' : 'bermudas';
  let shoes: Shoes = feels < 10 ? 'timberland' : 'championes';
  // joke mode: Brazilian wheelie-kid outfit. Not real riding gear (advise() warns).
  if (feels >= 33 && !rainy) return { jacket: 'brasil', pants: 'short-futbol', shoes: 'chancletas', gloves: false, rainSuit: false };
  if (rainy) {
    if (jacket === 'camisa' || jacket === 'remera') jacket = 'rompevientos';
    if (pants === 'bermudas') pants = 'jean-negro';
    shoes = 'timberland';
  }
  return { jacket, pants, shoes, gloves: feels < 14 || rainy, rainSuit: rainy };
}

export function advise(w: Weather, speed: number): Advice {
  const feels = feelsOnBike(w.temp, w.wind, speed);
  const rainy = w.rainNow || w.rainProb >= 60;
  const outfit = pickOutfit(feels, rainy);
  const alerts: string[] = [];
  if (STORM.has(w.code)) alerts.push('Tormenta eléctrica: mejor no salir en moto');
  if (w.gusts > 70) alerts.push(`Ráfagas de ${w.gusts.toFixed(0)} km/h: muy peligroso`);
  else if (w.gusts > 50 || w.wind > 40) alerts.push(`Viento fuerte (ráfagas ${w.gusts.toFixed(0)} km/h): con cuidado`);
  if (w.rainNow && HEAVY_RAIN.has(w.code)) alerts.push('Lluvia fuerte: piso resbaladizo y poca visibilidad');
  else if (!rainy && w.rainProb >= 30) alerts.push(`${w.rainProb}% de lluvia en 4 h: llevá el traje en la mochila`);
  if (outfit.jacket === 'brasil') alerts.push('Modo Brasil 2006: es joda, en chancletas y short no se anda en moto');
  if (speed > 110) alerts.push('Más de 110 km/h: el viento te enfría mucho más (y ojo con las multas)');
  if (feels < -5) alerts.push('Riesgo de hipotermia en viajes largos');
  return { feels, level: level(feels), outfit, alerts };
}
