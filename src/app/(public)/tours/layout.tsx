import type { Metadata } from 'next';
import { buildMetadata } from '@/lib/seo';

export const metadata: Metadata = {
  ...buildMetadata({
    title: 'Поиск туров с перелётом',
    description: 'Подберите тур с перелётом: выберите направление, даты и состав туристов. Сравните предложения и перейдите к бронированию.',
    path: '/tours',
  }),
  // Это выдача по датам и фильтрам. Для SEO будут отдельные контентные страницы.
  robots: { index: false, follow: true },
};

export default function ToursLayout({ children }: { children: React.ReactNode }) {
  return children;
}
