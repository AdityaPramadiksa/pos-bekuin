import { useEffect, useState } from 'react';
import {
  connectPrinter,
  connectedPrinterName,
  disconnectPrinter,
  printBytes,
} from '../printer/bluetooth';
import { linesToEscPos } from '../printer/receipt';
import type { Shop } from './useShop';
import { identity } from './receipt';

export function Device({ shop }: { shop: Shop }) {
  const [printer, setPrinter] = useState(connectedPrinterName);
  const [alias, setAlias] = useState(() => localStorage.getItem('alpukat-printer-label') ?? '');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    const timer = setInterval(() => setPrinter(connectedPrinterName()), 1000);
    return () => clearInterval(timer);
  }, []);
  async function command(test: boolean) {
    setBusy(true);
    setMsg('');
    try {
      if (test) {
        await printBytes(
          linesToEscPos([
            ...identity(shop),
            { kind: 'divider' },
            { kind: 'text', text: 'TES PRINTER - BUKAN TRANSAKSI', align: 'center' },
            { kind: 'feed' },
          ]),
        );
        setMsg('Tes dikirim ke printer');
      } else if (printer) disconnectPrinter();
      else await connectPrinter();
    } catch (e) {
      setMsg(e instanceof Error ? e.message : 'Printer tidak tersedia');
    } finally {
      setPrinter(connectedPrinterName());
      setBusy(false);
    }
  }
  return (
    <section className="space-y-3 border-y border-stone-200 py-5 text-sm">
      <h2 className="text-base font-bold">Printer Bluetooth</h2>
      <label className="block">
        Nama panggilan di HP ini
        <input
          value={alias}
          placeholder="Printer kasir"
          maxLength={32}
          className="mt-1 h-12 w-full rounded-xl border border-stone-300 px-3 text-base"
          onChange={(e) => {
            setAlias(e.target.value);
            localStorage.setItem('alpukat-printer-label', e.target.value);
          }}
        />
      </label>
      <p className="break-words">
        {alias || 'Printer kasir'} · {printer ? 'Tersambung ke ' + printer : 'Belum tersambung'}
      </p>
      <div className="flex gap-3 font-semibold text-emerald-800">
        <button
          className="min-h-11 rounded-lg bg-emerald-50 px-4"
          disabled={busy}
          onClick={() => command(false)}
        >
          {printer ? 'Putuskan' : 'Hubungkan'}
        </button>
        <button
          className="min-h-11 px-3 disabled:text-stone-400"
          disabled={!printer || busy}
          onClick={() => command(true)}
        >
          Cetak tes
        </button>
      </div>
      <p className="text-stone-600">
        Tes memakai profil yang sudah disimpan. Koneksi dipakai bersama Bekuin di tab ini.
      </p>
      {msg && <p role="status">{msg}</p>}
    </section>
  );
}
