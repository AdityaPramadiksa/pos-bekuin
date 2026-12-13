import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth';

export interface Shop {
  phone: string;
  address: string;
  footer: string;
  manager: boolean;
  name: string;
  price: number;
}
export function useShop() {
  const id = useAuthStore((s) => s.user?.id);
  return useQuery({
    queryKey: ['alpukat', id, 'shop'],
    queryFn: async () => (await api.get<{ shop: Shop | null }>('/alpukat')).data,
    staleTime: 0,
    gcTime: 0,
  });
}
export interface Stock {
  tracked: boolean;
  grams: number;
  batches: Array<{
    id: string;
    note: string;
    grams: number;
    remaining: number;
    createdAt: string;
    value: number;
  }>;
}
export function useStock() {
  const id = useAuthStore((s) => s.user?.id);
  return useQuery({
    queryKey: ['alpukat', id, 'stock'],
    queryFn: async () => (await api.get<Stock>('/alpukat/stock')).data,
    staleTime: 0,
    gcTime: 0,
    refetchInterval: 30000,
  });
}
