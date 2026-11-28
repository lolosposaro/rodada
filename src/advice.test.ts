import { describe, expect, it } from 'vitest';
import { advise, feelsOnBike, pickOutfit, type Weather } from './advice';

const calm: Weather = { temp: 18, wind: 0, gusts: 0, rainNow: false, rainProb: 0, code: 0 };

describe('feelsOnBike', () => {
  it('matches the portfolio console formula', () => {
    expect(feelsOnBike(5, 10, 80)).toBe(-3.1);
    expect(feelsOnBike(18, 10, 80)).toBe(15.4);
    expect(feelsOnBike(30, 10, 80)).toBe(29);
  });
  it('gets colder the faster you go', () => {
    expect(feelsOnBike(12, 0, 120)).toBeLessThan(feelsOnBike(12, 0, 40));
  });
});

describe('pickOutfit', () => {
  it('cold → brown jacket + Timberland', () => {
    expect(pickOutfit(3, false)).toMatchObject({ jacket: 'marron', pants: 'jean-negro', shoes: 'timberland', gloves: true });
  });
  it('really hot → t-shirt + shorts + sneakers', () => {
    expect(pickOutfit(28, false)).toMatchObject({ jacket: 'remera', pants: 'bermudas', shoes: 'championes', gloves: false });
  });
  it('warm → open skater shirt, not yet a t-shirt', () => {
    expect(pickOutfit(25, false).jacket).toBe('camisa');
  });
  it('rain never leaves you in shorts or sneakers', () => {
    expect(pickOutfit(28, true)).toMatchObject({ jacket: 'rompevientos', pants: 'jean-negro', shoes: 'timberland', rainSuit: true });
  });
  it('extreme heat → Brasil 2006 joke outfit, never in the rain', () => {
    expect(pickOutfit(34, false)).toMatchObject({ jacket: 'brasil', pants: 'short-futbol', shoes: 'chancletas' });
    expect(pickOutfit(34, true).jacket).toBe('rompevientos');
    expect(advise({ ...calm, temp: 40 }, 20).alerts.join(' ')).toMatch(/Brasil/);
  });
  it('boundaries', () => {
    expect(pickOutfit(13.9, false).jacket).toBe('moto-forro');
    expect(pickOutfit(14, false).jacket).toBe('moto');
    expect(pickOutfit(19, false).jacket).toBe('rompevientos');
    expect(pickOutfit(23, false).jacket).toBe('camisa');
    expect(pickOutfit(27, false).jacket).toBe('remera');
  });
});

describe('advise', () => {
  it('speed changes the outfit', () => {
    expect(advise({ ...calm, temp: 20 }, 30).outfit.jacket).not.toBe(advise({ ...calm, temp: 20 }, 130).outfit.jacket);
  });
  it('warns on storm and high speed', () => {
    const a = advise({ ...calm, code: 95, rainNow: true }, 120);
    expect(a.alerts.join(' ')).toMatch(/Tormenta/);
    expect(a.alerts.join(' ')).toMatch(/110/);
  });
});
