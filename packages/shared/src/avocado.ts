export interface AvocadoInput {
  mode: 'GRAM' | 'KG' | 'NOMINAL';
  // Kedua satuan berat dinormalisasi ke gram sebelum dikirim.
  input: number;
  actualGrams?: number;
  recalculate: boolean;
  price: number;
}
export interface AvocadoSale extends Omit<AvocadoInput, 'actualGrams'> {
  phone: string;
  address: string;
  footer: string;
  payment: string | null;
  tendered: number | null;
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

export const avocadoPayments = ['Tunai', 'QRIS', 'Transfer'] as const;
export const avocadoKinds = [
  'Operasional',
  'Beli buah',
  'Setor modal',
  'Tarik pribadi',
  'Rusak',
  'Stok awal',
] as const;
export interface AvocadoLedger {
  sales: Array<
    Pick<
      AvocadoSale,
      'number' | 'createdAt' | 'total' | 'actualGrams' | 'targetGrams' | 'payment'
    > & { cost: number | null }
  >;
  entries: Array<{
    id: string;
    batchId: string | null;
    grams: number | null;
    createdAt: string;
    kind: string;
    note: string;
    amount: number;
    payment: string;
  }>;
}
export function summarizeAvocado({ sales, entries }: AvocadoLedger) {
  const revenue = sales.reduce((a, s) => a + s.total, 0);
  const grams = sales.reduce((a, s) => a + (s.actualGrams ?? s.targetGrams ?? 0), 0);
  const missing = sales.filter((s) => s.cost === null).length;
  const cost = sales.reduce((a, s) => a + (s.cost ?? 0), 0);
  const amount = (kind: string) =>
    entries.reduce((a, e) => (e.kind === kind ? a + e.amount : a), 0);
  const loss = amount('Rusak');
  const expenses = amount('Operasional');
  const purchases = amount('Beli buah');
  const deposits = amount('Setor modal');
  const withdrawals = amount('Tarik pribadi');
  const payments = [...avocadoPayments, 'Belum tercatat'].map((method) => {
    const total = sales.reduce(
      (a, s) => ((s.payment ?? 'Belum tercatat') === method ? a + s.total : a),
      0,
    );
    const flow = entries.reduce(
      (a, e) =>
        e.payment === method && e.kind !== 'Rusak' && e.kind !== 'Stok awal'
          ? a + (e.kind === 'Setor modal' ? e.amount : -e.amount)
          : a,
      0,
    );
    return { method, total, net: total + flow };
  });
  return {
    loss,
    revenue,
    grams,
    missing,
    cost,
    expenses,
    purchases,
    deposits,
    withdrawals,
    payments,
    profit: missing ? null : revenue - cost - expenses - loss,
    net: revenue + deposits - purchases - expenses - withdrawals,
  };
}
