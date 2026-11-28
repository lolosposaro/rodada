import './style.css';
import { advise, BIKES, LABELS, type BikeId, type Weather } from './advice';
import { fetchWeather, WMO } from './weather';
import type { RideView } from './scene';

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const temp = $<HTMLInputElement>('temp'), speed = $<HTMLInputElement>('speed');

// default until the fetch answers (or if it fails): a mild Montevideo day
const st: { w: Weather; place: string; speed: number; bike: BikeId } = {
  w: { temp: 15, wind: 10, gusts: 20, rainNow: false, rainProb: 0, code: 2 },
  place: 'manual', speed: 60, bike: 'pulsar',
};
let view: RideView | null = null;

$('bikes').innerHTML = (Object.keys(BIKES) as BikeId[]).map(id => `<button data-id="${id}">${BIKES[id]}</button>`).join('');

function render() {
  const a = advise(st.w, st.speed);
  const rainy = st.w.rainNow || st.w.rainProb >= 60;
  temp.value = String(st.w.temp);
  $('tempo').textContent = `${st.w.temp.toFixed(1)} °C`;
  speed.value = String(st.speed);
  $('speedo').textContent = `${st.speed} km/h`;
  $('rain').querySelectorAll('button').forEach(b => b.classList.toggle('on', (b.dataset.v === '1') === rainy));
  $('bikes').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.id === st.bike));
  $('wxinfo').textContent = st.place === 'manual' ? 'modo manual' :
    `${st.place} · ${WMO[st.w.code] ?? '?'} · viento ${st.w.wind.toFixed(0)} km/h · lluvia ${st.w.rainProb}% (4 h)`;

  const o = a.outfit;
  const color = a.feels < 8 ? 'blue' : a.feels < 15 ? 'aqua' : a.feels < 25 ? 'yellow' : 'red';
  $('wear').innerHTML = `<div><span class="feels ${color}">${a.feels.toFixed(1)} °C</span> <span class="dim">en la moto · ${a.level}</span></div>
    <ul>
      <li><span class="k">arriba</span>${LABELS[o.jacket]}</li>
      <li><span class="k">abajo</span>${LABELS[o.pants]}</li>
      <li><span class="k">pies</span>${LABELS[o.shoes]}</li>
      <li><span class="k">manos</span>${o.gloves ? 'guantes' : o.jacket === 'brasil' ? 'nada (es joda)' : 'guantes finos (opcional)'}</li>
      ${o.rainSuit ? '<li><span class="k">lluvia</span>traje de lluvia arriba de todo</li>' : ''}
    </ul>`;
  $('warn').hidden = !a.alerts.length;
  $('alerts').innerHTML = a.alerts.map(t => `<p>${t}</p>`).join('');
  $('hud').innerHTML = `<b class="yellow">${st.speed} km/h</b> · sensación <b class="${color}">${a.feels.toFixed(1)} °C</b> · ${a.level} · ${BIKES[st.bike]}`;

  view?.set({ bike: st.bike, speed: st.speed, outfit: o, rainy, sky: rainy ? 'rain' : st.w.code >= 3 ? 'cloudy' : 'clear' });
}

async function load(city: string) {
  const btn = $<HTMLButtonElement>('wx').querySelector('button')!;
  btn.disabled = true;
  btn.textContent = '...';
  try {
    const r = await fetchWeather(city);
    st.w = r.w;
    st.place = r.place;
  } catch (e) {
    st.place = 'manual';
    $('wxinfo').textContent = `error: ${(e as Error).message}`;
  } finally {
    btn.disabled = false;
    btn.textContent = 'consultar';
  }
  render();
  if (st.place === 'manual') $('wxinfo').textContent += ' · usando modo manual';
}

$('wx').addEventListener('submit', e => { e.preventDefault(); load($<HTMLInputElement>('city').value.trim() || 'Montevideo'); });
temp.addEventListener('input', () => { st.w = { ...st.w, temp: +temp.value }; st.place = 'manual'; render(); });
speed.addEventListener('input', () => { st.speed = +speed.value; render(); });
$('presets').addEventListener('click', e => { const b = (e.target as HTMLElement).closest('button'); if (b) { st.speed = +b.textContent!; render(); } });
$('rain').addEventListener('click', e => {
  const b = (e.target as HTMLElement).closest('button');
  if (!b) return;
  const on = b.dataset.v === '1';
  st.w = { ...st.w, rainNow: on, rainProb: on ? 90 : 0, code: on ? 63 : 2 };
  st.place = 'manual';
  render();
});
$('wheelie').addEventListener('click', () => view?.wheelie());
$('bikes').addEventListener('click', e => { const b = (e.target as HTMLElement).closest('button'); if (b) { st.bike = b.dataset.id as BikeId; render(); } });

document.addEventListener('keydown', e => {
  if ((e.target as HTMLElement).matches?.('input') && (e.target as HTMLInputElement).type === 'text') return;
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const ids = Object.keys(BIKES) as BikeId[];
  if (e.key === 'h' || e.key === 'l') { st.speed = Math.max(0, Math.min(160, st.speed + (e.key === 'l' ? 10 : -10))); render(); }
  else if (e.key === 'm') { st.bike = ids[(ids.indexOf(st.bike) + 1) % ids.length]; render(); }
  else if (e.key === 'r') view?.recenter();
  else if (e.key === 'w') view?.wheelie();
  else if (e.key === ' ' && !(e.target as HTMLElement).closest?.('button, input')) { e.preventDefault(); view?.wheelie(); } // space = wheelie (not page scroll)
});

render();
// 3D is lazy so the panels show up instantly and the page works without WebGL
import('./scene').then(({ RideView }) => {
  try {
    view = new RideView($('canvas'));
    render();
  } catch {
    $('canvas').innerHTML = '<p class="nogl">Tu navegador no tiene WebGL: igual te digo qué ponerte ←</p>';
  }
});
load('Montevideo');
