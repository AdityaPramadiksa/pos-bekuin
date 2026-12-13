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
