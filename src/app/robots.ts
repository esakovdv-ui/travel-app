import type { MetadataRoute } from 'next';
import { getSiteUrl } from '@/lib/seo';

export default function robots(): MetadataRoute.Robots {
  return {
    rules: {
      userAgent: '*',
      allow: '/',
      // Поиск доступен обходу, чтобы робот мог прочитать noindex в метаданных.
      // robots.txt не заменяет авторизацию и запрет индексации приватных страниц.
      disallow: ['/api/', '/admin', '/account', '/go/'],
    },
    sitemap: new URL('/sitemap.xml', getSiteUrl()).toString(),
  };
}
