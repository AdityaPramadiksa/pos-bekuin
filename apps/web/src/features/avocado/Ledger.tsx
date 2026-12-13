import { useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import {
  avocadoKinds,
  avocadoPayments,
  summarizeAvocado,
  type AvocadoLedger,
  businessDateKey,
} from '@bekuin/shared';
import { api, errorMessage } from '@/lib/api';
import { useAuthStore } from '@/stores/auth';
import { periodRange, type PeriodKey, PERIOD_OPTIONS } from '../finance/periods';
import { date, num, rp } from './receipt';
import { useStock, type Stock } from './useShop';

const field = 'block rounded-xl border border-stone-300 w-full min-w-0 px-3 h-12 text-base mt-1';
const btn = 'rounded-xl bg-emerald-800 text-white font-semibold px-4 min-h-12';
function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-2 border-b border-stone-100 py-3 text-sm">
      <span className="min-w-0 break-words text-stone-600">{label}</span>
      <strong>{value}</strong>
    </div>
  );
}
function exportLedger(data: AvocadoLedger, range: string) {
  const rows = [
    ['WITA', 'Jenis', 'Nomor / catatan', 'Metode', 'Gram', 'Rupiah', 'HPP / rusak'],
    ...data.sales.map((s) => [
      date(s.createdAt),
      'Penjualan',
      s.number,
      s.payment,
      s.actualGrams ?? s.targetGrams,
      s.total,
      s.cost,
    ]),
    ...data.entries.map((e) => [
      date(e.createdAt),
      e.kind,
      e.note,
      ['Rusak', 'Stok awal'].includes(e.kind) ? '' : e.payment,
      e.grams,
      e.kind === 'Rusak' ? '' : e.amount,
      e.kind === 'Rusak' ? e.amount : '',
    ]),
  ];
  const csv = rows
    .map((row) =>
      row
        .map((v) => {
          const str = String(v ?? '').replaceAll('"', '""');
          return '"' + (/^\s*[=+@-]/.test(str) ? "'" : '') + str + '"';
        })
        .join(','),
    )
    .join('\r\n');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' }));
  a.download = 'alpukat-' + range + '.csv';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
function Entry({ stock, done }: { stock: Stock; done: () => void }) {
  const [kind, setKind] = useState<string>('Beli buah');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const submitting = useRef(false);
  const [requestId] = useState(() => crypto.randomUUID());
  const loss = kind === 'Rusak';
  const opening = kind === 'Stok awal';
  const fruit = loss || opening || kind === 'Beli buah';
  return (
    <form
      className="space-y-3 py-4 text-sm"
      onSubmit={async (e) => {
        e.preventDefault();
        if (submitting.current) return;
        submitting.current = true;
        setBusy(true);
        setMsg('');
        const form = new FormData(e.currentTarget);
        try {
          await api.post('/alpukat/entries', {
            kind,
            requestId,
            note: form.get('note'),
            amount: Number(form.get('amount')),
            payment: form.get('payment') ?? 'Tunai',
            grams: fruit ? Number(form.get('grams')) : undefined,
            batchId: loss ? form.get('batchId') : undefined,
          });
          done();
        } catch (err) {
          setMsg(errorMessage(err));
        } finally {
          submitting.current = false;
          setBusy(false);
        }
      }}
    >
      <label className="block">
        Jenis catatan
        <select className={field} value={kind} onChange={(e) => setKind(e.target.value)}>
          {avocadoKinds.map((k) => (
            <option key={k}>{k}</option>
          ))}
        </select>
      </label>
      <fieldset key={kind} className="min-w-0 space-y-3" disabled={busy}>
        {opening && <p>Masukkan stok yang sudah ada beserta nilai modalnya. Kas tidak berubah.</p>}
        {loss && (
          <label className="block">
            Batch asal
            <select name="batchId" className={field} required>
              <option value="">Pilih batch</option>
              {stock.batches.map((b) => (
                <option value={b.id} key={b.id}>
                  {date(b.createdAt)} · {b.note} · {num(b.remaining)} g
                </option>
              ))}
            </select>
          </label>
        )}
        {fruit && (
          <label className="block">
            Berat (gram)
            <input name="grams" className={field} inputMode="numeric" required pattern="[0-9]+" />
          </label>
        )}
        {!loss && (
          <label className="block">
            {fruit ? 'Total modal batch' : 'Jumlah'} (Rp)
            <input name="amount" className={field} inputMode="numeric" required pattern="[0-9]+" />
          </label>
        )}
        {!loss && !opening && (
          <label className="block">
            Metode
            <select name="payment" className={field}>
              {avocadoPayments.map((m) => (
                <option key={m}>{m}</option>
              ))}
            </select>
          </label>
        )}
        <label className="block">
          {loss ? 'Alasan rusak' : fruit ? 'Pemasok / nama batch' : 'Keterangan'}
          <input name="note" maxLength={100} className={field} required />
        </label>
        {msg && <p role="alert">{msg}</p>}
        <button className={btn + ' w-full'}>Simpan catatan</button>
      </fieldset>
    </form>
  );
}
function Totals({ data, home }: { data: AvocadoLedger; home: boolean }) {
  const s = summarizeAvocado(data);
  const count = data.sales.length;
  const daily = new Map<string, number>();
  for (const sale of data.sales) {
    const day = businessDateKey(new Date(sale.createdAt));
    daily.set(day, (daily.get(day) ?? 0) + sale.total);
  }
  return (
    <>
      <div className="border-b border-stone-200 py-5">
        <p className="text-sm">Omzet {home ? 'hari ini' : 'periode ini'}</p>
        <p className="text-3xl font-bold text-emerald-900">{rp(s.revenue)}</p>
        <p className="mt-1 text-sm">
          {count} transaksi · {num(s.grams / 1000)} kg terjual
        </p>
        {data.sales.some((x) => !x.actualGrams) && (
          <p className="text-xs">Termasuk target saat berat aktual kosong.</p>
        )}
      </div>
      <Row label="Rata-rata transaksi" value={rp(count ? Math.round(s.revenue / count) : 0)} />
      <Row label="Modal buah terjual" value={s.missing ? 'Tidak lengkap' : rp(s.cost)} />
      <Row label="Laba kotor" value={s.missing ? '—' : rp(s.revenue - s.cost)} />
      <Row label="Kerugian buah rusak" value={rp(s.loss)} />
      <Row label="Operasional" value={rp(s.expenses)} />
      <Row label="Estimasi laba bersih" value={s.profit === null ? '—' : rp(s.profit)} />
      {s.missing > 0 && (
        <p className="py-2 text-sm">
          {s.missing} transaksi tanpa data modal. Laba belum dapat dihitung.
        </p>
      )}
      {!home && (
        <>
          <h3 className="mt-6 font-bold">Arus kas</h3>
          <Row label="Pembelian buah" value={rp(s.purchases)} />
          <Row label="Setor modal" value={rp(s.deposits)} />
          <Row label="Tarik pribadi" value={rp(s.withdrawals)} />
          <Row label="Perubahan kas semua metode" value={rp(s.net)} />
          <p className="mt-2 text-xs text-stone-600">
            Pembelian mengurangi kas. Laba memakai modal buah yang terjual dan rusak.
          </p>
          <h3 className="mt-6 font-bold">Penjualan per metode</h3>
          {s.payments
            .filter((m) => m.total || m.method !== 'Belum tercatat')
            .map((m) => (
              <Row key={m.method} label={m.method} value={rp(m.total)} />
            ))}
          <Row label="Perubahan kas tunai" value={rp(s.payments[0].net)} />
          <h3 className="mt-6 font-bold">Omzet harian · WITA</h3>
          {[...daily].map(([day, value]) => (
            <Row key={day} label={day} value={rp(value)} />
          ))}
          <h3 className="mt-6 font-bold">Catatan keuangan</h3>
          {!data.entries.length && <p className="py-3 text-sm">Belum ada catatan.</p>}
          {data.entries.map((e) => (
            <Row
              key={e.id}
              label={
                e.kind +
                ' · ' +
                e.note +
                ' · ' +
                date(e.createdAt) +
                (e.grams ? ' · ' + num(e.grams) + ' g' : '') +
                (['Rusak', 'Stok awal'].includes(e.kind) ? '' : ' · ' + e.payment)
              }
              value={rp(e.amount)}
            />
          ))}
        </>
      )}
    </>
  );
}
export function Ledger({ home, manager }: { home: boolean; manager: boolean }) {
  const id = useAuthStore((s) => s.user?.id);
  const stock = useStock();
  const [adding, setAdding] = useState(false);
  const [notice, setNotice] = useState('');
  const [period, setPeriod] = useState<PeriodKey>('today');
  const [custom, setCustom] = useState(() => periodRange('today'));
  const range = period === 'custom' ? custom : periodRange(period);
  const report = useQuery({
    queryKey: ['alpukat', id, 'ledger', range],
    enabled: manager,
    gcTime: 0,
    staleTime: 0,
    refetchInterval: 30000,
    queryFn: async () => (await api.get<AvocadoLedger>('/alpukat/ledger', { params: range })).data,
  });
  const info = stock.data;
  return (
    <section className="pb-8">
      <h2 className="my-3 text-lg font-bold">{home ? 'Beranda' : 'Keuangan & stok'}</h2>
      {stock.error && <p>{errorMessage(stock.error)}</p>}
      {info && (
        <>
          <div className="rounded-xl bg-emerald-50 px-4 py-3 text-emerald-950">
            <p className="text-sm">Stok saat ini</p>
            <p className="text-xl font-bold">
              {info.tracked ? num(info.grams / 1000) + ' kg' : 'Belum dicatat'}
            </p>
            {manager && (
              <p className="text-sm">
                {info.batches.length} batch · {rp(info.batches.reduce((a, b) => a + b.value, 0))}{' '}
                modal tersisa
              </p>
            )}
          </div>
          {!home && manager && (
            <>
              <button
                className={btn + ' mt-3 w-full'}
                onClick={() => {
                  setAdding(!adding);
                  setNotice('');
                }}
              >
                {adding ? 'Tutup formulir' : '+ Catat stok atau kas'}
              </button>
              {adding && (
                <Entry
                  stock={info}
                  done={() => {
                    setAdding(false);
                    setNotice('Catatan tersimpan hari ini');
                    void stock.refetch();
                    void report.refetch();
                  }}
                />
              )}
              <p role="status" className="mt-2 text-sm">
                {notice}
              </p>
              <details className="py-3 text-sm">
                <summary className="cursor-pointer font-semibold">
                  Batch aktif · terlama dijual dulu
                </summary>
                {info.batches.map((b) => (
                  <Row
                    key={b.id}
                    label={
                      b.note +
                      ' · ' +
                      date(b.createdAt) +
                      ' · ' +
                      num(b.remaining) +
                      ' / ' +
                      num(b.grams) +
                      ' g'
                    }
                    value={rp(b.value)}
                  />
                ))}
                {!info.batches.length && <p>Catat stok awal atau pembelian.</p>}
              </details>
            </>
          )}
        </>
      )}
      {manager && !home && (
        <>
          <label className="block pt-4 text-sm font-semibold">
            Periode laporan
            <select
              className={field}
              value={period}
              onChange={(e) => setPeriod(e.target.value as PeriodKey)}
            >
              {PERIOD_OPTIONS.map((o) => (
                <option key={o.key} value={o.key}>
                  {o.label}
                </option>
              ))}
            </select>
          </label>
          {period === 'custom' && (
            <div className="grid grid-cols-2 gap-2">
              {(['from', 'to'] as const).map((k) => (
                <input
                  type="date"
                  aria-label={k === 'from' ? 'Dari' : 'Sampai'}
                  key={k}
                  className={field}
                  value={custom[k]}
                  onChange={(e) => e.target.value && setCustom({ ...custom, [k]: e.target.value })}
                />
              ))}
            </div>
          )}
        </>
      )}
      {manager &&
        (report.error ? (
          <p>{errorMessage(report.error)}</p>
        ) : report.data ? (
          <>
            <Totals home={home} data={report.data} />
            {!home && (
              <button
                className={btn + ' mt-4 w-full'}
                onClick={() => exportLedger(report.data, range.from + '-' + range.to)}
              >
                Unduh CSV
              </button>
            )}
          </>
        ) : (
          <p>Memuat laporan…</p>
        ))}
    </section>
  );
}
