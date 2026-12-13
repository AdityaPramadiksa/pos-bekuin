import { avocadoQuote, type AvocadoInput } from '@bekuin/shared';
const base: AvocadoInput = { mode: 'NOMINAL', input: 23000, price: 20000, recalculate: false };
describe('Harga alpukat', () => {
  it('berat dalam gram, termasuk kg yang dinormalisasi', () => {
    expect(avocadoQuote({ ...base, mode: 'KG', input: 1350 })?.total).toBe(27000);
    expect(avocadoQuote({ ...base, mode: 'GRAM', input: 750 })?.total).toBe(15000);
    expect(avocadoQuote({ ...base, mode: 'GRAM', input: 500, price: 20001 })?.total).toBe(10001);
  });
  it('nominal tetap sampai kasir memilih hitung ulang', () => {
    const input = { ...base, actualGrams: 1170 };
    expect(avocadoQuote(input)).toEqual({ targetGrams: 1150, actualGrams: 1170, total: 23000 });
    expect(avocadoQuote({ ...input, recalculate: true })?.total).toBe(23400);
    expect(avocadoQuote({ ...base, price: 30000 })?.targetGrams).toBe(767);
  });
  it('menolak input tidak valid', () => {
    for (const input of [0, -1, 1.5, NaN]) expect(avocadoQuote({ ...base, input })).toBeNull();
    expect(avocadoQuote({ ...base, recalculate: true })).toBeNull();
    expect(avocadoQuote({ ...base, mode: 'GRAM', input: 2147483647 })).toBeNull();
  });
});

import { summarizeAvocado } from '@bekuin/shared';
import { witaRange } from './finance';
import { valueLeft } from './stock';
it('modal kumulatif tetap bulat hingga gram terakhir', () => {
  const b = { amount: 10000, grams: 3 };
  expect([3, 2, 1, 0].map((g) => valueLeft(b, g))).toEqual([10000, 6667, 3333, 0]);
});
it('kerusakan mengurangi laba, pembelian mengurangi kas', () => {
  const sale = {
    number: 'ALP',
    createdAt: '',
    total: 23000,
    cost: 14040,
    actualGrams: 1170,
    targetGrams: 1150,
    payment: 'Tunai',
  };
  const base = { id: 'a', createdAt: '', batchId: null, grams: null, note: '', payment: 'Tunai' };
  const entries = [
    { ...base, kind: 'Beli buah', amount: 144000 },
    { ...base, kind: 'Rusak', amount: 3000 },
    { ...base, kind: 'Operasional', amount: 960 },
  ];
  expect(summarizeAvocado({ sales: [sale], entries })).toMatchObject({
    grams: 1170,
    profit: 5000,
    net: -121960,
  });
  expect(summarizeAvocado({ sales: [{ ...sale, cost: null }], entries }).profit).toBeNull();
});
it('periode mengikuti tengah malam WITA', () => {
  expect(witaRange({ from: '2026-12-13', to: '2026-12-13' })).toEqual({
    gte: new Date('2026-12-12T16:00Z'),
    lt: new Date('2026-12-13T16:00Z'),
  });
});
