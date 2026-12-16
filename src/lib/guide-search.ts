export const guideCountries: Record<string, string> = {
  '/destinations/turkey': 'TR',
  '/destinations/egypt': 'EG',
  '/destinations/thailand': 'TH',
  '/collections/with-children': '',
  '/collections/short-trips': '',
};

export type GuideSelection = { country?: string; city?: string };
export function guideGoal(goal: 'guide_select' | 'guide_search' | 'guide_offer', page: string) {
  const { ym } = window as Window & { ym?: (...args: unknown[]) => void };
  ym?.(109401746, 'reachGoal', goal, { page });
}
