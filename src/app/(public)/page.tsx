import { PuteshaInline } from '@/components/putesha/putesha-inline';
import { GuideLinks } from '@/components/guides/guide';
import Link from 'next/link';
import { buildMetadata } from '@/lib/seo';
import { APP_NAME, APP_DESCRIPTION } from '@/lib/constants';
import { readThematicRows, fetchRowHotels, thematicHref, type ThematicRowHotels } from '@/lib/thematic-rows';
import { readSearchTags } from '@/lib/search-tags';
import type { HotelData } from '@/components/tours/hotel-card';
import {
  UmbrellaIcon, GlobeIcon, AirplaneTakeoffIcon, AirplaneLandingIcon,
  MapPinIcon, SuitcaseIcon,
} from '@/components/icons';
import ThematicRowBlock from '@/components/ThematicRowBlock';
import styles from './home.module.css';

function tagIcon(icon: string) {
  switch (icon) {
    case 'globe':            return <GlobeIcon weight="regular" size={18} />;
    case 'airplane-takeoff': return <AirplaneTakeoffIcon weight="regular" size={18} />;
    case 'airplane-landing': return <AirplaneLandingIcon weight="regular" size={18} />;
    case 'map-pin':          return <MapPinIcon weight="regular" size={18} />;
    case 'suitcase':         return <SuitcaseIcon weight="regular" size={18} />;
    case 'umbrella-duotone': return <UmbrellaIcon weight="duotone" size={18} />;
    default:                 return <UmbrellaIcon weight="regular" size={18} />;
  }
}

export const metadata = buildMetadata({
  title: APP_NAME,
  description:
    APP_DESCRIPTION
});

export default async function HomePage() {
  const searchTags = readSearchTags()
    .filter(t => t.enabled)
    .sort((a, b) => a.order - b.order);

  const rowConfigs = readThematicRows()
    .filter(r => r.enabled)
    .sort((a, b) => a.order - b.order);

  // Последовательно — чтобы не словить rate-limit LT API при параллельных запросах
  const rowResults: ThematicRowHotels[] = [];
  for (const r of rowConfigs) {
    const result = await fetchRowHotels(r.id, r.search).catch((err) => {
      console.error(`[thematic-rows] Ошибка ряда "${r.id}":`, err);
      return { hotels: [] as HotelData[], wl: {} };
    });
    rowResults.push(result);
  }

  const thematicRows = rowConfigs.map((config, i) => ({
    ...config,
    href: thematicHref(config, rowResults[i].startDate),
    items: rowResults[i].hotels,
    wl: rowResults[i].wl,
  }));

  return (
    <main className={styles.page}>
      <section className={styles.categorySection}>
        <div className="shell">
          <h1 className={styles.homeTitle}>Поиск туров и отелей</h1>
          <div className={styles.categoryRail}>
            {searchTags.map((item) => (
              <Link className={styles.categoryChip} href={item.href} key={item.id}>
                <span className={styles.categoryIcon}>{tagIcon(item.icon)}</span>
                <span className={styles.categoryText}>{item.label}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className={styles.thematicSection}>
        {thematicRows.map((collection) => (
          <ThematicRowBlock key={collection.id} collection={collection} />
        ))}
      </section>
      <section className="shell">
        <h2><Link href="/destinations">Направления</Link> и <Link href="/collections">подборки</Link></h2>
        <GuideLinks />
        <Link href="/research">Исследования цен на туры</Link>
      </section>
      <PuteshaInline />
    </main>
  );
}
