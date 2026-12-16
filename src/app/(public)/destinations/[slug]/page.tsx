import { GuidePage, metadata as build } from '@/components/guides/guide';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  return build('destinations', (await params).slug);
}

export default async function Page({ params }: Props) {
  return <GuidePage kind="destinations" slug={(await params).slug} />;
}
