// Open-Meteo (free, no key), same calls as the portfolio's moto console.
import type { Weather } from './advice';

const RAIN = new Set([51, 53, 55, 61, 63, 65, 80, 81, 82, 95, 96, 99]);

export const WMO: Record<number, string> = {
  0: 'despejado', 1: 'casi despejado', 2: 'parcialmente nublado', 3: 'nublado', 45: 'niebla', 48: 'niebla con escarcha',
  51: 'llovizna leve', 53: 'llovizna', 55: 'llovizna intensa', 61: 'lluvia leve', 63: 'lluvia', 65: 'lluvia intensa',
  71: 'nieve leve', 73: 'nieve', 75: 'nieve intensa', 80: 'chubascos leves', 81: 'chubascos', 82: 'chubascos intensos',
  95: 'tormenta', 96: 'tormenta con granizo', 99: 'tormenta severa',
};

export async function fetchWeather(city: string): Promise<{ place: string; w: Weather }> {
  const geo = await (await fetch(`https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=10&language=es&format=json`)).json();
  if (!geo.results?.length) throw new Error(`no encontré "${city}"`);
  const p = geo.results.find((r: { country_code: string }) => r.country_code === 'UY') ?? geo.results[0];
  const q = new URLSearchParams({
    latitude: p.latitude, longitude: p.longitude,
    current: 'temperature_2m,precipitation,weathercode,windspeed_10m,windgusts_10m',
    hourly: 'precipitation_probability',
    forecast_days: '1', timezone: 'auto', windspeed_unit: 'kmh',
  });
  const res = await fetch(`https://api.open-meteo.com/v1/forecast?${q}`);
  if (!res.ok) throw new Error(`clima no disponible (${res.status})`);
  const d = await res.json();
  const c = d.current;
  const h = new Date().getHours();
  const probs: number[] = d.hourly.precipitation_probability.slice(h, h + 4);
  return {
    place: `${p.name}, ${p.country ?? ''}`,
    w: {
      temp: c.temperature_2m, wind: c.windspeed_10m, gusts: c.windgusts_10m, code: c.weathercode,
      rainNow: c.precipitation > 0.05 || RAIN.has(c.weathercode),
      rainProb: probs.length ? Math.round(Math.max(...probs)) : 0,
    },
  };
}
