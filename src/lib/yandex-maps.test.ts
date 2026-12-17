import { test } from 'node:test';
import { strict as assert } from 'node:assert';
import { loadYandexMaps } from './yandex-maps';

test('a failed bundle cannot intercept the next load, and callers share a single retry', async () => {
  const mockWindow: Record<string, unknown> = { setTimeout, clearTimeout };
  const tags = new Set(['__ymaps_other_0']);
  let requests = 0;
  let online = false;
  const mockDocument = {
    createElement: () => ({ remove() {} }),
    querySelectorAll(selector: string) {
      return Array.from(tags)
        .filter((ns) => ns.startsWith(selector.split('"')[1]))
        .map((ns) => ({ remove: () => tags.delete(ns) }));
    },
    head: {
      append(script: HTMLScriptElement) {
        const params = new URL(script.src).searchParams;
        const ns = params.get('ns')!;
        const failure = params.get('onerror')!;
        requests++;
        if (!online) {
          (mockWindow[failure] as () => void)();
          return;
        }
        tags.add('__ymaps_' + ns + '_123');
        const api = {
          ready: (callback: () => void) => {
            if (requests === 2) (mockWindow[failure] as () => void)();
            else callback();
          },
          Map: class {},
          Placemark: class {},
          templateLayoutFactory: {},
        };
        mockWindow[ns] = api;
        script.onload?.call(script, new Event('load'));
      },
    },
  };
  const originals = Object.getOwnPropertyDescriptors(globalThis);
  const mocks = {
    window: mockWindow,
    document: mockDocument,
    navigator: {
      get onLine() {
        return online;
      },
    },
  };
  try {
    for (const [name, value] of Object.entries(mocks))
      Object.defineProperty(globalThis, name, { value, configurable: true });
    await assert.rejects(loadYandexMaps('test'));
    assert.equal(requests, 1);
    online = true;
    const first = loadYandexMaps('test');
    assert.equal(first, loadYandexMaps('test'));
    const api = await first;
    assert.equal(requests, 3);
    assert.deepEqual([...tags], ['__ymaps_other_0', '__ymaps_motripMaps3_123']);
    assert.equal(await loadYandexMaps('test'), api);
    assert.equal(requests, 3);
  } finally {
    for (const name of Object.keys(mocks)) {
      if (originals[name]) Object.defineProperty(globalThis, name, originals[name]);
      else Reflect.deleteProperty(globalThis, name);
    }
  }
});
