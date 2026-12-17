import { getHotels } from '@/lib/leveltravel';

// Only read the existing supplier search. Never accept a URL or start a new search.
export async function POST(request: Request) {
  const invalid = () => Response.json({ points: [] }, { status: 400 });
  if (
    !request.headers.get('content-type')?.startsWith('application/json') ||
    Number(request.headers.get('content-length')) > 2048
  )
    return invalid();
  const body = await request.json().catch(() => null);
  const { requestId, ids } = body || {};
  if (
    typeof requestId !== 'string' ||
    !/^[a-zA-Z0-9+/_=-]{12,512}$/.test(requestId) ||
    !Array.isArray(ids) ||
    !ids.length ||
    ids.length > 20 ||
    !ids.every((id) => typeof id === 'string' && /^[1-9]\d{0,11}$/.test(id))
  )
    return invalid();
  try {
    const { hotels } = await getHotels(requestId, AbortSignal.timeout(10000));
    const points = [];
    for (const { hotel } of hotels ?? []) {
      const { id, lat, long } = hotel ?? {};
      if (
        ids.includes(String(id)) &&
        Number.isFinite(lat) &&
        Number.isFinite(long) &&
        Math.abs(lat) <= 85 &&
        Math.abs(long) <= 180 &&
        (lat || long)
      )
        points.push({ id: String(id), lat, long });
    }
    return Response.json({ points });
  } catch {
    return Response.json({ points: [] }, { status: 503 });
  }
}
