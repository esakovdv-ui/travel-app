import type { Metadata } from 'next';
import { buildMetadata } from '@/lib/seo';

export const metadata: Metadata = {
  ...buildMetadata({
    title: 'Поиск отелей без перелёта',
    description: 'Найдите отель без перелёта: выберите направление, даты и состав гостей. Сравните варианты проживания и перейдите к бронированию.',
    path: '/hotels',
  }),
  robots: { index: false, follow: true },
};

export default function HotelsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
