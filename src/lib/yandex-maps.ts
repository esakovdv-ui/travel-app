export type Coordinates = [latitude: number, longitude: number];

export interface YandexMap {
  container: { fitToViewport(): void };
  behaviors: { disable(name: string): void };
  getZoom(): number;
  getGlobalPixelCenter(): Coordinates;
  options: { get(name: "projection"): { toGlobalPixels(point: Coordinates, zoom: number): Coordinates } };
  events: { add(name: string, callback: () => void): void; remove(name: string, callback: () => void): void };
  geoObjects: { add(marker: unknown): void; removeAll(): void };
  setCenter(center: Coordinates, zoom: number): void;
  setBounds(bounds: [Coordinates, Coordinates], options: { checkZoomRange: boolean; zoomMargin: number }): void;
  destroy(): void;
}

export interface YandexMaps {
  ready(callback: () => void): void;
  Map: new (container: HTMLElement, options: { center: Coordinates; zoom: number; controls: string[] }) => YandexMap;
  templateLayoutFactory: { createClass(template: string): unknown };
  Placemark: new (
    coordinates: Coordinates,
    properties: { iconContent: string; hintContent: string },
    options: { iconLayout: unknown; iconShape: { type: string; coordinates: number[][] }; zIndex: number },
  ) => { events: { add(event: 'click', callback: () => void): void } };
}

let mapsPromise: Promise<YandexMaps> | undefined;

export function loadYandexMaps(apiKey: string): Promise<YandexMaps> {
  if (mapsPromise) return mapsPromise;

  mapsPromise = new Promise<YandexMaps>((resolve, reject) => {
    const script = document.createElement('script');
    script.src = `https://api-maps.yandex.ru/2.1/?apikey=${encodeURIComponent(apiKey)}&lang=ru_RU`;
    script.referrerPolicy = 'strict-origin-when-cross-origin';
    const timeout = window.setTimeout(fail, 15000);

    function fail() {
      window.clearTimeout(timeout);
      script.remove();
      reject(new Error('Не удалось загрузить Яндекс Карты'));
    }

    // A slow SDK may already own the global namespace when the user retries.
    // Wait for that instance rather than evaluating a second copy.
    const ready = () => {
      const api = (window as Window & { ymaps?: YandexMaps }).ymaps;
      if (!api) return fail();
      api.ready(() => {
        window.clearTimeout(timeout);
        resolve(api);
      });
    };
    if ((window as Window & { ymaps?: YandexMaps }).ymaps?.ready) {
      ready();
    } else {
      script.onerror = fail;
      script.onload = ready;
      document.head.append(script);
    }
  }).catch(error => {
    mapsPromise = undefined;
    throw error;
  });

  return mapsPromise;
}
