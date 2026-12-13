import { SwitchShop } from '../avocado/SwitchShop';
import {
  BellRing,
  BookOpen,
  ChevronRight,
  Cog,
  CreditCard,
  Landmark,
  Link2,
  type LucideIcon,
  Printer,
  ReceiptText,
  UserRound,
  Users,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { PageHeader } from '@/components/PageHeader';

interface MenuLink {
  label: string;
  description: string;
  icon: LucideIcon;
  to: string;
}

const SECTIONS: { title: string; items: MenuLink[] }[] = [
  {
    title: 'Master Data',
    items: [
      {
        label: 'Menu & Harga',
        description: 'Kategori, produk, varian, foto, tandai habis',
        icon: UtensilsCrossed,
        to: '/admin/lainnya/menu',
      },
      {
        label: 'Metode Bayar',
        description: 'Cash, Transfer, QRIS, e-wallet',
        icon: CreditCard,
        to: '/admin/lainnya/metode-bayar',
      },
      {
        label: 'Rekening Bank',
        description: 'Nomor rekening tujuan untuk pelanggan yang bayar Transfer',
        icon: Landmark,
        to: '/admin/lainnya/rekening',
      },
      {
        label: 'Cek Uang Masuk DANA',
        description: 'Notifikasi DANA di HP admin jadi pembanding bukti bayar QRIS',
        icon: BellRing,
        to: '/admin/lainnya/qris-otomatis',
      },
      {
        label: 'Link Order Online',
        description: 'Bagikan link & QR ke WhatsApp/Instagram, atur ongkir',
        icon: Link2,
        to: '/admin/lainnya/order-online',
      },
      // Self-order QR meja dinonaktifkan sementara (v2.4); halaman /admin/lainnya/meja tetap ada.
      {
        label: 'Bahan, Resep & HPP',
        description: 'Bahan baku, resep bertingkat, kemasan',
        icon: BookOpen,
        to: '/admin/lainnya/resep',
      },
      {
        label: 'Pelanggan & Alias',
        description: 'Data pelanggan, alias produk parser',
        icon: Users,
        to: '/admin/lainnya/pelanggan',
      },
    ],
  },
  {
    title: 'Keuangan',
    items: [
      {
        label: 'Pengeluaran & Shift Kasir',
        description: 'Biaya operasional, buka/tutup kasir',
        icon: Wallet,
        to: '/admin/lainnya/keuangan',
      },
      {
        label: 'Laporan',
        description: 'Penjualan, laba rugi, arus kas, tutup hari, export',
        icon: ReceiptText,
        to: '/admin/lainnya/laporan',
      },
    ],
  },
  {
    title: 'Sistem',
    items: [
      {
        label: 'Pengguna',
        description: 'Akun staff dan admin',
        icon: Users,
        to: '/admin/lainnya/pengguna',
      },
      {
        label: 'Pengaturan Toko',
        description: 'Info toko, struk, QRIS, jam buka, self-order',
        icon: Cog,
        to: '/admin/lainnya/pengaturan',
      },
      {
        label: 'Printer',
        description: 'Pairing printer Bluetooth 58mm, tes print',
        icon: Printer,
        to: '/admin/lainnya/printer',
      },
      {
        label: 'Akun',
        description: 'Ganti password, keluar',
        icon: UserRound,
        to: '/admin/lainnya/akun',
      },
    ],
  },
];

export function AdminMorePage() {
  return (
    <>
      <PageHeader title="Lainnya" />
      <div className="mx-auto max-w-xl space-y-5 p-4 md:p-6">
        <SwitchShop />
        {SECTIONS.map((section) => (
          <section key={section.title}>
            <h2 className="mb-2 px-1 text-xs font-semibold tracking-wide text-stone-500 uppercase">
              {section.title}
            </h2>
            <ul className="divide-y divide-stone-100 overflow-hidden rounded-2xl bg-white shadow-sm">
              {section.items.map((item) => {
                const content = (
                  <>
                    <item.icon className="size-5 shrink-0 text-stone-500" />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-medium">{item.label}</p>
                      <p className="truncate text-xs text-stone-500">{item.description}</p>
                    </div>
                    <ChevronRight className="size-4 text-stone-400" />
                  </>
                );
                return (
                  <li key={item.label}>
                    <Link to={item.to} className="flex items-center gap-3 p-4 hover:bg-stone-50">
                      {content}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </section>
        ))}
      </div>
    </>
  );
}
