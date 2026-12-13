import { useQuery } from '@tanstack/react-query';
import { api } from '@/lib/api';
import { useAuthStore } from '@/stores/auth';

export interface Shop {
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
