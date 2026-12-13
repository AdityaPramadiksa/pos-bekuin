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
export function avocadoLines(s: AvocadoSale) {
  const lines: ReceiptLine[] = [
    { kind: 'text', text: s.name, align: 'center', bold: true },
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
  lines.push(
    { kind: 'divider' },
    { kind: 'pair', left: 'TOTAL', right: rp(s.total), bold: true },
    { kind: 'feed' },
  );
  return lines;
}
