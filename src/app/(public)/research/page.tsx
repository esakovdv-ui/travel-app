import Link from 'next/link';
import { buildMetadata } from '@/lib/seo';
import { ResearchIndex } from '@/components/research/charts';
import s from '@/components/research/research.module.css';

export const metadata = buildMetadata({
  path: '/research',
  title: 'Исследования цен на туры и спроса на отдых',
  description:
    'Сравниваем цены на семейные туры и изучаем, как путешественники выбирают курорты. Исходные данные и методика расчёта.',
});

export default function Research() {
  return (
    <main className={`shell ${s.page}`}>
      <nav className={s.crumb} aria-label="Хлебные крошки">
        <Link href="/">Главная</Link> / Исследования
      </nav>
      <h1>Исследования</h1>
      <ResearchIndex />
      <a className={s.crumb} href="/guides/credits-world.html">
        Фотографии и лицензии
      </a>
    </main>
  );
}
