import { GuideIndex, metadata as build } from '@/components/guides/guide';

export const metadata = build('collections');

export default function Page() {
  return <GuideIndex kind="collections" />;
}
