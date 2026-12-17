// Explicit opt-in: sends one real query in a new, isolated chat. No account or real contacts.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { setTimeout as wait } from 'node:timers/promises';

if (!process.env.PUTESHA_TEST_QUERY) throw new Error('Set PUTESHA_TEST_QUERY for a live test');
const origin = 'https://motrip.ru';
async function call(cookie, body) {
  const response = await fetch(origin + '/putesha/api/chat', {
    method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json', Cookie: cookie },
    body: JSON.stringify(body), signal: AbortSignal.timeout(body.action === 'message' ? 150000 : 10000),
  });
  assert.equal(response.status, 200, body.action + ' returned HTTP ' + response.status);
  return { cookie: response.headers.get('set-cookie')?.split(';')[0], ...await response.json() };
}

const { cookie } = await call('', { action: 'history' });
assert.ok(cookie?.startsWith('putesha_chat='));
const requestId = randomUUID();
const progress = { action: 'progress', requestId };
let done = false;
const response = call(cookie, { action: 'message', requestId, question: process.env.PUTESHA_TEST_QUERY })
  .finally(() => { done = true; });
const stages = new Set();
await Promise.all([response, (async () => {
  for (let delay = 350; !done; delay = 1250) {
    await wait(delay);
    if (done) break;
    const { stage } = await call(cookie, progress);
    if (stage && !stages.has(stage)) {
      console.log(stage);
      stages.add(stage);
      assert.equal((await call('', progress)).stage, null);
      assert.equal((await call(cookie, { ...progress, requestId: randomUUID() })).stage, null);
    }
  }
})()]);
const result = await response;
assert.equal((await call(cookie, progress)).stage, null);
assert.ok(result.answer?.length);
assert.ok(!/техническая ошибка|слишком много запросов/i.test(result.answer));
assert.ok(stages.size);
console.log('Verified isolation and cleanup. Search:', result.searched, 'offers:', result.offers?.length);
