import { GuideIndex, metadata as build } from '@/components/guides/guide';

export const metadata = build('destinations');

export default function Page() {
  return <GuideIndex kind="destinations" />;
}
