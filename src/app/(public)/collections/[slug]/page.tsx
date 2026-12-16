import { GuidePage, metadata as build } from '@/components/guides/guide';

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props) {
  return build('collections', (await params).slug);
}

export default async function Page({ params }: Props) {
  return <GuidePage kind="collections" slug={(await params).slug} />;
}
