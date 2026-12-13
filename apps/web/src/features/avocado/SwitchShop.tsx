import { ArrowLeftRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useShop } from './useShop';
export function SwitchShop() {
  const shop = useShop().data?.shop;
  return shop ? (
    <Link
      to="/alpukat"
      className="flex items-center gap-3 rounded-2xl bg-white p-4 text-sm font-medium shadow-sm"
    >
      <ArrowLeftRight className="size-5 text-stone-500" />
      Ganti usaha<span className="ml-auto truncate text-stone-600">{shop.name}</span>
    </Link>
  ) : null;
}
