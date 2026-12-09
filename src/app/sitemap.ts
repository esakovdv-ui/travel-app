import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/seo';

export default function sitemap(): MetadataRoute.Sitemap {
  // Только опубликованные канонические страницы, предназначенные для поиска.
  // /about и /stories перенаправляются, /tours и /hotels — служебные выдачи.
  // Дату изменения добавляем, когда есть дата реального обновления контента.
  return [{ url: new URL('/', getSiteUrl()).toString() }];
}
