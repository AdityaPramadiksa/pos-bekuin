import type { AvocadoSale } from '@bekuin/shared';
import type { ReceiptLine } from '../printer/receipt';
export const num = (value: number) => value.toLocaleString('id-ID');
export const rp = (value: number) => 'Rp' + num(value);
export const date = (s: string) =>
  new Date(s).toLocaleString('id-ID', {
    dateStyle: 'short',
    timeStyle: 'short',
    timeZone: 'Asia/Makassar',
  }) + ' WITA';
export function identity(s: Pick<AvocadoSale, 'name' | 'phone' | 'address'>) {
  const lines: ReceiptLine[] = [{ kind: 'text', text: s.name, align: 'center', bold: true }];
  for (const text of [s.address, s.phone])
    if (text) lines.push({ kind: 'text', text, align: 'center' });
  return lines;
}
export function avocadoLines(s: AvocadoSale) {
  const lines: ReceiptLine[] = [
    ...identity(s),
    { kind: 'text', text: s.number },
    { kind: 'text', text: date(s.createdAt) },
    { kind: 'divider' },
    { kind: 'pair', left: 'Alpukat / kg', right: rp(s.price) },
  ];
  if (s.targetGrams) lines.push({ kind: 'pair', left: 'Target', right: num(s.targetGrams) + ' g' });
  if (s.actualGrams)
    lines.push({
      kind: 'pair',
      left: s.targetGrams ? 'Aktual' : 'Berat',
      right: num(s.actualGrams) + ' g',
    });
  lines.push({ kind: 'divider' }, { kind: 'pair', left: 'TOTAL', right: rp(s.total), bold: true });
  if (s.payment) lines.push({ kind: 'pair', left: 'Pembayaran', right: s.payment });
  if (s.tendered)
    lines.push(
      { kind: 'pair', left: 'Diterima', right: rp(s.tendered) },
      { kind: 'pair', left: 'Kembali', right: rp(s.tendered - s.total) },
    );
  if (s.footer) lines.push({ kind: 'divider' }, { kind: 'text', text: s.footer, align: 'center' });
  lines.push({ kind: 'feed' });
  return lines;
}
