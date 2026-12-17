export type Coordinates = [latitude: number, longitude: number];

export interface YandexMap {
  container: { fitToViewport(): void };
  behaviors: { disable(name: string): void };
  getZoom(): number;
  getGlobalPixelCenter(): Coordinates;
  options: { get(name: 'projection'): { toGlobalPixels(point: Coordinates, zoom: number): Coordinates } };
  events: { add(name: string, callback: () => void): void; remove(name: string, callback: () => void): void };
  geoObjects: { add(marker: unknown): void; removeAll(): void };
  setCenter(center: Coordinates, zoom: number): void;
  setBounds(
    bounds: [Coordinates, Coordinates],
    options: { checkZoomRange: boolean; zoomMargin: number },
  ): void;
  destroy(): void;
}

export interface YandexMaps {
  ready(callback: () => void): void;
  Map: new (
    container: HTMLElement,
    options: { center: Coordinates; zoom: number; controls: string[] },
  ) => YandexMap;
  templateLayoutFactory: { createClass(template: string): unknown };
  Placemark: new (
    coordinates: Coordinates,
    properties: { iconContent: string; hintContent: string },
    options: { iconLayout: unknown; iconShape: { type: string; coordinates: number[][] }; zIndex: number },
  ) => { events: { add(event: 'click', callback: () => void): void } };
}

let mapsPromise: Promise<YandexMaps> | undefined;
let sequence = 0;

// The bootstrap can succeed while the separate Yandex module bundle fails.
// A partially initialized namespace never becomes ready, even on a manual retry.
function loadAttempt(apiKey: string, remaining: number): Promise<YandexMaps> {
  const namespace = 'motripMaps' + ++sequence;
  const errorCallback = namespace + 'Error';
  const globals = window as unknown as Record<string, unknown>;
  return new Promise((resolve, reject) => {
    const script = document.createElement('script');
    const params = new URLSearchParams({
      apikey: apiKey,
      lang: 'ru_RU',
      ns: namespace,
      onerror: errorCallback,
    });
    script.src = 'https://api-maps.yandex.ru/2.1/?' + params;
    script.referrerPolicy = 'strict-origin-when-cross-origin';
    let settled = false;
    const timeout = window.setTimeout(fail, Math.min(10000, remaining));

    function cleanup() {
      settled = true;
      window.clearTimeout(timeout);
      script.onerror = script.onload = null;
      delete globals[errorCallback];
    }
    function fail() {
      if (settled) return;
      cleanup();
      script.remove();
      // JS API 2.1 matches the first script for its version, including failed
      // bundles. Only discard tags created for this particular attempt.
      document
        .querySelectorAll(`script[data-ymaps-api-ns^="__ymaps_${namespace}_"]`)
        .forEach((element) => element.remove());
      delete globals[namespace];
      reject(new Error('Не удалось загрузить Яндекс Карты'));
    }

    globals[errorCallback] = fail;
    script.onerror = fail;
    script.onload = () => {
      const api = globals[namespace] as YandexMaps | undefined;
      if (!api?.ready) return fail();
      api.ready(() => {
        if (settled) return;
        if (!api.Map || !api.Placemark || !api.templateLayoutFactory) return fail();
        cleanup();
        resolve(api);
      });
    };
    document.head.append(script);
  });
}

async function connect(apiKey: string): Promise<YandexMaps> {
  const deadline = Date.now() + 20000;
  const delays = [350, 800, 1400, 2400, 3500];
  for (let attempt = 0; ; attempt++) {
    try {
      return await loadAttempt(apiKey, deadline - Date.now());
    } catch (error) {
      const delay = delays[attempt];
      if (!navigator.onLine || delay === undefined || Date.now() + delay >= deadline) throw error;
      await new Promise((resolve) => setTimeout(resolve, delay));
      if (Date.now() >= deadline) throw error;
    }
  }
}

export function loadYandexMaps(apiKey: string): Promise<YandexMaps> {
  if (!mapsPromise) {
    mapsPromise = connect(apiKey).catch((error) => {
      mapsPromise = undefined;
      throw error;
    });
  }
  return mapsPromise;
}
