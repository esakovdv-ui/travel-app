import Link from 'next/link';
import { BrandLogo } from './brand-logo';
import { readSearchTags } from '@/lib/search-tags';
import { LEGAL_DOCS } from '@/lib/constants';
import { guideHeadings, guides } from '@/lib/travel-guides';
import styles from './site-footer.module.css';

export function SiteFooter() {
  // Путеводители берём из админки (/admin/search-tags) — там у каждого тега
  // лежит рабочий href вида /tours?toCountry=TR. Раньше в футере были
  // захардкоженные /tours?category=warm, которые приложение не читает,
  // и все три ссылки вели на пустой экран поиска.
  const destinations = readSearchTags()
    .filter((t) => t.enabled)
    .sort((a, b) => a.order - b.order)
    .slice(0, 5);

  return (
    <footer className={styles.footer}>
      <div className="shell">
        <div className={styles.inner}>
          <div className={styles.brand}>
            <BrandLogo className={styles.logo} inverted />
            <p className={styles.tagline}>
              Туры с перелётом и отели без перелёта. Выберите направление и даты поездки.
            </p>

            <nav className={styles.columnLinks} aria-label="Основные разделы">
              <Link href="/tours">Подобрать тур</Link>
              <Link href="/hotels">Отели без перелёта</Link>
            </nav>
          </div>

          <div className={styles.column}>
            <h4>Туры по странам</h4>
            <nav className={styles.columnLinks} aria-label="Туры по странам">
              {destinations.map((tag) => (
                <Link key={tag.id} href={tag.href}>{tag.label}</Link>
              ))}
            </nav>
          </div>

          <div className={styles.column}>
            <h4>Путеводители</h4>
            <nav className={styles.columnLinks} aria-label="Путеводители">
              {guides.filter(g => g.kind === 'destinations').map(g => (
                <Link key={g.slug} href={`/destinations/${g.slug}`}>{guideHeadings[g.slug] ?? g.name}</Link>
              ))}
              <Link href="/destinations">Все путеводители</Link>
            </nav>
          </div>

          <div className={styles.column}>
            <h4>Подборки</h4>
            <nav className={styles.columnLinks} aria-label="Подборки">
              {guides.filter(g => g.kind === 'collections').map(g => (
                <Link key={g.slug} href={`/collections/${g.slug}`}>{g.name}</Link>
              ))}
              <Link href="/collections">Все подборки</Link>
            </nav>
            <h4>Исследования</h4>
            <nav className={styles.columnLinks} aria-label="Исследования">
              <Link href="/research">Цены на туры</Link>
            </nav>
          </div>

          <div className={styles.column}>
            <h4>Документы</h4>
            <nav className={styles.columnLinks} aria-label="Правовые документы">
              <a href={LEGAL_DOCS.privacy.url} target="_blank" rel="noopener noreferrer">
                {LEGAL_DOCS.privacy.label}
              </a>
              <a href={LEGAL_DOCS.personalData.url} target="_blank" rel="noopener noreferrer">
                {LEGAL_DOCS.personalData.label}
              </a>
              <a href={LEGAL_DOCS.mailing.url} target="_blank" rel="noopener noreferrer">
                {LEGAL_DOCS.mailing.label}
              </a>
            </nav>
          </div>
        </div>

        <div className={styles.bottom}>
          <p className={styles.copyright}>Мои путешествия © {new Date().getFullYear()}</p>
          <div className={styles.accentLine} aria-hidden="true">
            <span className={`${styles.dot} ${styles.dotBlue}`} />
            <span className={`${styles.dot} ${styles.dotRed}`} />
            <span className={`${styles.dot} ${styles.dotYellow}`} />
          </div>
        </div>
      </div>
    </footer>
  );
}
