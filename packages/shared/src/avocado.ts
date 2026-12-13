export interface AvocadoInput {
  mode: 'GRAM' | 'KG' | 'NOMINAL';
  // Kedua satuan berat dinormalisasi ke gram sebelum dikirim.
  input: number;
  actualGrams?: number;
  recalculate: boolean;
  price: number;
}
export interface AvocadoSale extends Omit<AvocadoInput, 'actualGrams'> {
  number: string;
  name: string;
  createdAt: string;
  targetGrams: number | null;
  actualGrams: number | null;
  total: number;
}

export function avocadoQuote({ mode, input, actualGrams, recalculate, price }: AvocadoInput) {
  const valid = (n: number) => Number.isSafeInteger(n) && n > 0 && n <= 2147483647;
  if (!valid(input) || !valid(price) || (actualGrams !== undefined && !valid(actualGrams)))
    return null;
  const nominal = mode === 'NOMINAL';
  if ((!nominal && actualGrams !== undefined) || (recalculate && !actualGrams)) return null;
  const grams = nominal ? Math.round((input * 1000) / price) : input;
  const actual = nominal ? (actualGrams ?? null) : input;
  const total = nominal && !recalculate ? input : Math.round(((actual ?? 0) * price) / 1000);
  if (!valid(grams) || !valid(total)) return null;
  return { targetGrams: nominal ? grams : null, actualGrams: actual, total };
}
