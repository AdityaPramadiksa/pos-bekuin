import { useEffect, useRef, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { ArrowLeftRight, History, Printer, House, Plus, Wallet, UserRound } from 'lucide-react';
import { Ledger } from './Ledger';
import { Device } from './Device';
import { avocadoPayments, avocadoQuote, type AvocadoInput, type AvocadoSale } from '@bekuin/shared';
import { api, errorMessage } from '@/lib/api';
import { useAuthStore } from '@/stores/auth';
import { connectPrinter, connectedPrinterName, printBytes } from '../printer/bluetooth';
import { linesToEscPos, linesToText } from '../printer/receipt';
import { useShop, useStock, type Shop } from './useShop';
import { avocadoLines, date, num, rp } from './receipt';

const primary =
  'flex min-h-14 w-full items-center justify-center gap-2 rounded-xl bg-emerald-800 font-semibold text-white disabled:opacity-50';
const field =
  'mt-1 min-h-12 w-full rounded-xl border border-stone-300 bg-white px-3 text-lg focus:outline-emerald-700';
const link = 'inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-emerald-800';
function parse(value: string, kg = false) {
  if (!kg) return /^\d+$/.test(value) ? Number(value) : 0;
  if (!/^\d+([,.]\d{0,3})?$/.test(value)) return 0;
  const [whole, part = ''] = value.split(/[,.]/);
  return Number(whole + part.padEnd(3, '0'));
}
export function Cashier() {
  const { data, error, isPending, refetch } = useShop();
  if (!data?.shop)
    return (
      <div className="p-6">
        {isPending ? 'Memuat…' : error ? errorMessage(error) : 'Tidak ada akses alpukat'}{' '}
        <Link to="/" className={link}>
          Kembali
        </Link>
      </div>
    );
  return <Register shop={data.shop} refetch={refetch} />;
}
function Register({ shop, refetch }: { shop: Shop; refetch: () => Promise<unknown> }) {
  const user = useAuthStore((s) => s.user)!;

  const [page, setPage] = useState<'sale' | 'edit' | 'history' | 'home' | 'finance'>('sale');
  const scroll = useRef<HTMLDivElement>(null);
  const stock = useStock();
  const [payment, setPayment] = useState<string>('Tunai');
  const [cash, setCash] = useState('');
  const tabs = [
    ['home', 'Beranda', House],
    ['history', 'Riwayat', History],
    ['sale', 'Jual', Plus],
    ['finance', 'Keuangan', Wallet],
    ['edit', 'Profil', UserRound],
  ] as const;
  const [saved, setSaved] = useState<AvocadoSale>();
  const [mode, setMode] = useState<AvocadoInput['mode']>('KG');
  const [raw, setRaw] = useState('');
  const [actual, setActual] = useState('');
  const [recalculate, setRecalculate] = useState(false);
  const [busy, setBusy] = useState(false);
  const lock = useRef(false);
  const [message, setMessage] = useState('');
  const [requestId, setId] = useState(() => crypto.randomUUID());
  const [height, setHeight] = useState(window.visualViewport?.height);
  useEffect(() => {
    const v = window.visualViewport;
    const resize = () => setHeight(v?.height);
    v?.addEventListener('resize', resize);
    return () => v?.removeEventListener('resize', resize);
  }, []);
  const nominal = mode === 'NOMINAL';
  const draft: AvocadoInput = {
    mode,
    price: shop.price,
    input: parse(raw, mode === 'KG'),
    actualGrams: actual ? parse(actual) : undefined,
    recalculate,
  };
  const quote = avocadoQuote(draft);
  const tendered = payment === 'Tunai' && cash ? parse(cash) : undefined;
  const short = quote && tendered !== undefined && tendered < quote.total;
  const insufficient =
    quote &&
    stock.data?.tracked &&
    (quote.actualGrams ?? quote.targetGrams ?? 0) > stock.data.grams;
  function reset(next: AvocadoInput['mode']) {
    setMode(next);
    setRaw('');
    setActual('');
    setRecalculate(false);
    setMessage('');
    setId(crypto.randomUUID());
  }
  async function print(sale: AvocadoSale, retry = false) {
    try {
      if (!connectedPrinterName()) {
        if (!retry) {
          setMessage('Printer belum terhubung. Ketuk Cetak ulang untuk menyambungkan.');
          return;
        }
        await connectPrinter();
      }
      await printBytes(linesToEscPos(avocadoLines(sale)));
      setMessage('Struk dikirim ke printer');
    } catch {
      setMessage('Cetak gagal. Periksa koneksi printer.');
    }
  }
  async function run(action: () => Promise<void>) {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setMessage('');
    try {
      await action();
    } catch (e) {
      setMessage(errorMessage(e));
      void refetch();
    } finally {
      setBusy(false);
      lock.current = false;
    }
  }
  function go(next: typeof page) {
    scroll.current?.scrollTo(0, 0);
    setPage(next);
    setSaved(undefined);
    setMessage('');
  }
  return (
    <main
      style={{ height }}
      className="mx-auto flex h-dvh max-w-lg flex-col bg-white text-stone-900 tabular-nums"
    >
      <div ref={scroll} className="flex-1 overflow-y-auto px-5">
        <header className="flex items-center justify-between border-b border-stone-200 py-2">
          <Link className={link} to={user.role === 'ADMIN' ? '/admin/order/baru' : '/staff/order'}>
            <ArrowLeftRight size={17} />
            Ganti usaha
          </Link>
          <button className={link} disabled={busy} onClick={() => go('edit')}>
            <Printer size={18} />
            Printer
          </button>
        </header>
        <h1 className="mt-3 text-xl font-bold break-words">{shop.name}</h1>
        {saved ? (
          <section className="space-y-4 py-6">
            <h2 className="text-lg font-bold text-emerald-800">Transaksi tersimpan</h2>
            <pre className="mx-auto w-fit border-y border-dashed py-4 text-sm">
              {linesToText(avocadoLines(saved))}
            </pre>
            <button disabled={busy} className={link} onClick={() => run(() => print(saved, true))}>
              <Printer size={18} />
              Cetak ulang
            </button>
          </section>
        ) : page === 'home' || page === 'finance' ? (
          <Ledger key={page} manager={shop.manager} home={page === 'home'} />
        ) : page === 'history' ? (
          <Sales
            userId={user.id}
            select={(s) => {
              setSaved(s);
              scroll.current?.scrollTo(0, 0);
            }}
          />
        ) : page === 'edit' ? (
          <>
            <p className="mb-4 text-sm text-stone-500">
              {user.name} · {shop.manager ? 'Admin' : 'Kasir'}
            </p>
            <Device shop={shop} />
            <form
              className="space-y-4 py-5"
              onSubmit={(event) => {
                event.preventDefault();
                const form = new FormData(event.currentTarget);
                void run(async () => {
                  await api.patch('/alpukat', {
                    name: shop.manager ? String(form.get('name')).trim() : shop.name,
                    ...(shop.manager
                      ? {
                          phone: form.get('phone'),
                          address: form.get('address'),
                          footer: form.get('footer'),
                        }
                      : {}),
                    price: parse(String(form.get('price'))),
                  });
                  await refetch();
                  go('sale');
                });
              }}
            >
              <label className="block">
                Nama usaha
                <input
                  className={field}
                  required
                  name="name"
                  readOnly={!shop.manager}
                  maxLength={32}
                  defaultValue={shop.name}
                />
              </label>
              <label className="block">
                Harga per kg (Rp)
                <input
                  className={field}
                  name="price"
                  inputMode="numeric"
                  required
                  pattern="[0-9]+"
                  defaultValue={shop.price}
                />
              </label>
              {shop.manager &&
                (['phone', 'address', 'footer'] as const).map((k) => (
                  <label className="block" key={k}>
                    {{ phone: 'Nomor HP', address: 'Alamat', footer: 'Pesan penutup struk' }[k]}
                    <input
                      className={field}
                      name={k}
                      defaultValue={shop[k]}
                      maxLength={k === 'phone' ? 26 : 32}
                      inputMode={k === 'phone' ? 'tel' : 'text'}
                    />
                  </label>
                ))}
              <button className={primary} disabled={busy}>
                Simpan pengaturan
              </button>
            </form>
          </>
        ) : (
          <>
            <div className="mb-2 flex items-center justify-between">
              <span>{rp(shop.price)} / kg</span>
              <button className={link} disabled={busy} onClick={() => go('edit')}>
                Ubah harga
              </button>
            </div>
            <fieldset disabled={busy} className="min-w-0 space-y-3 pb-4">
              <div className="flex rounded-xl bg-stone-100 p-1">
                {['Berat', 'Nominal'].map((label, i) => (
                  <button
                    key={label}
                    aria-pressed={nominal === Boolean(i)}
                    className="min-h-11 flex-1 rounded-lg font-semibold aria-pressed:bg-emerald-800 aria-pressed:text-white"
                    onClick={() => {
                      if (nominal !== Boolean(i)) reset(i ? 'NOMINAL' : 'KG');
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div>
                <label htmlFor="quantity" className="text-sm font-medium">
                  {nominal ? 'Nominal (Rp)' : 'Berat alpukat'}
                </label>
                <div className="mt-2 flex items-center rounded-xl border border-stone-300 px-3 focus-within:border-emerald-700">
                  <input
                    id="quantity"
                    className="h-16 min-w-0 flex-1 text-2xl font-semibold outline-none"
                    inputMode={mode === 'KG' ? 'decimal' : 'numeric'}
                    placeholder="0"
                    value={raw}
                    onChange={(e) => setRaw(e.target.value)}
                  />
                  {!nominal && (
                    <select
                      aria-label="Satuan"
                      className="h-12 font-semibold text-emerald-800"
                      value={mode}
                      onChange={(e) => reset(e.target.value === 'KG' ? 'KG' : 'GRAM')}
                    >
                      <option value="KG">kg</option>
                      <option value="GRAM">gram</option>
                    </select>
                  )}
                </div>
                {raw && !quote && (
                  <p role="alert">
                    Periksa berat atau nominal{mode === 'KG' ? ' (maks. 3 desimal)' : ''}.
                  </p>
                )}
              </div>
              {nominal && (
                <div>
                  <label>
                    Berat aktual (gram, opsional)
                    <input
                      className={field}
                      inputMode="numeric"
                      placeholder="Belum ditimbang"
                      value={actual}
                      onChange={(e) => {
                        setActual(e.target.value);
                        setRecalculate(false);
                      }}
                    />
                  </label>
                  {actual && (
                    <label className="flex min-h-12 items-center gap-2 text-sm">
                      <input
                        type="checkbox"
                        className="size-5 accent-emerald-800"
                        checked={recalculate}
                        onChange={(e) => setRecalculate(e.target.checked)}
                      />
                      Hitung ulang dari berat aktual
                    </label>
                  )}
                </div>
              )}
              <p className="text-sm text-stone-600">
                {stock.data?.tracked
                  ? 'Sisa stok ' + num(stock.data.grams) + ' g'
                  : 'Stok belum dicatat. Modal belum dapat dihitung.'}
              </p>
              {payment === 'Tunai' && (
                <label className="block text-sm font-medium">
                  Uang diterima (Rp)
                  <input
                    className={field}
                    inputMode="numeric"
                    placeholder="Kosong jika uang pas"
                    value={cash}
                    onChange={(e) => setCash(e.target.value)}
                  />
                </label>
              )}
            </fieldset>
          </>
        )}
      </div>
      {message && (
        <p role="status" className="px-5 py-2 text-sm">
          {message}
        </p>
      )}
      {(saved || page === 'sale') && (
        <footer className="border-t border-stone-200 px-5 py-4">
          {saved ? (
            <button className={primary} disabled={busy} onClick={() => go(page)}>
              {page === 'history' ? 'Kembali ke riwayat' : 'Transaksi baru'}
            </button>
          ) : (
            <>
              <div aria-live="polite" className="relative mb-3">
                <div className="absolute -top-3 right-0">
                  {' '}
                  <label className="text-sm font-medium">
                    <span className="sr-only">Pembayaran</span>
                    <select
                      className="h-11 rounded-lg bg-emerald-50 px-2 text-emerald-900"
                      disabled={busy}
                      value={payment}
                      onChange={(e) => {
                        setPayment(e.target.value);
                        setCash('');
                      }}
                    >
                      {avocadoPayments.map((p) => (
                        <option key={p}>{p}</option>
                      ))}
                    </select>
                  </label>
                </div>
                <p className="text-sm font-medium">
                  {nominal ? 'Target timbangan' : 'Total tagihan'}
                </p>
                <p className="mt-1 text-[clamp(1.5rem,8vw,2.5rem)] font-bold tracking-tight text-emerald-900">
                  {nominal ? num(quote?.targetGrams ?? 0) + ' gram' : rp(quote?.total ?? 0)}
                </p>
                {insufficient ? (
                  <p>Stok kurang</p>
                ) : (
                  quote &&
                  tendered !== undefined && (
                    <p>{short ? 'Uang kurang' : 'Kembali ' + rp(tendered - quote.total)}</p>
                  )
                )}
                {nominal && (
                  <p className="font-semibold">Total tagihan · {rp(quote?.total ?? 0)}</p>
                )}
              </div>
              <button
                className={primary}
                disabled={!quote || busy || !!short || !!insufficient}
                onClick={() =>
                  run(async () => {
                    const { data } = await api.post<AvocadoSale>('/alpukat/sales', {
                      ...draft,
                      payment,
                      tendered,
                      requestId,
                    });
                    scroll.current?.scrollTo(0, 0);
                    setSaved(data);
                    setCash('');
                    setPayment('Tunai');
                    void stock.refetch();
                    reset(mode);
                    await print(data);
                  })
                }
              >
                <Printer size={19} />
                {busy ? 'Memproses…' : 'Simpan dan cetak'}
              </button>
            </>
          )}
        </footer>
      )}
      {(!height || height > 520) && (
        <nav
          aria-label="Menu alpukat"
          className="flex shrink-0 border-t border-stone-200 bg-white pb-[env(safe-area-inset-bottom)]"
        >
          {tabs.map(([key, label, Icon]) =>
            key === 'finance' && !shop.manager ? null : (
              <button
                key={key}
                disabled={busy}
                aria-current={key === page ? 'page' : undefined}
                className="flex h-16 flex-1 flex-col items-center justify-center gap-1 text-[11px] font-semibold text-stone-500 aria-current:text-emerald-800"
                onClick={() => go(key)}
              >
                <Icon
                  className={
                    key === 'sale' ? 'size-8 rounded-full bg-emerald-800 p-1 text-white' : 'size-5'
                  }
                />
                {label}
              </button>
            ),
          )}
        </nav>
      )}
    </main>
  );
}
function Sales({ userId, select }: { userId: string; select: (s: AvocadoSale) => void }) {
  const [search, setSearch] = useState('');
  const [payment, setPayment] = useState('');
  const [before, setBefore] = useState<string>();
  const { data, error } = useQuery({
    queryKey: ['alpukat', userId, 'sales', before, search, payment],
    queryFn: async () =>
      (
        await api.get<AvocadoSale[]>('/alpukat/sales', {
          params: { before, search, payment: payment || undefined },
        })
      ).data,
    staleTime: 0,
    gcTime: 0,
  });
  return (
    <section>
      <h2 className="py-4 font-semibold">Riwayat</h2>
      <input
        type="search"
        aria-label="Nomor transaksi"
        placeholder="Cari nomor ALP"
        className={field}
        value={search}
        onChange={(e) => {
          setSearch(e.target.value);
          setBefore(undefined);
        }}
      />
      <select
        aria-label="Filter pembayaran"
        className={field + ' mb-3'}
        value={payment}
        onChange={(e) => {
          setPayment(e.target.value);
          setBefore(undefined);
        }}
      >
        <option value="">Semua pembayaran</option>
        {avocadoPayments.map((m) => (
          <option key={m}>{m}</option>
        ))}
      </select>
      {error
        ? errorMessage(error)
        : !data
          ? 'Memuat…'
          : !data.length
            ? 'Belum ada transaksi'
            : data.map((s) => (
                <button
                  key={s.number}
                  onClick={() => select(s)}
                  className="flex w-full items-center justify-between border-b border-stone-200 py-4 text-left text-sm"
                >
                  <span>
                    {s.number}
                    <br />
                    {date(s.createdAt)}
                    <br />
                    {s.payment} · {num(s.actualGrams ?? s.targetGrams ?? 0)} g
                  </span>
                  <strong>{rp(s.total)}</strong>
                </button>
              ))}
      <div className="flex justify-between">
        {before && (
          <button className={link} onClick={() => setBefore(undefined)}>
            Terbaru
          </button>
        )}
        {data?.length === 50 && (
          <button className={link} onClick={() => setBefore(data[49].number)}>
            Lebih lama
          </button>
        )}
      </div>
    </section>
  );
}
