import { strict as assert } from 'node:assert';
import { test } from 'node:test';
import { requestChat } from './chat-api';

test('returns a successful answer without changing the retry identifier', async () => {
  const body = { action: 'message', question: 'Анапа', requestId: 'same-request' };
  const fetchImpl = (async (_url, init) => {
    assert.deepEqual(JSON.parse(String(init?.body)), body);
    return new Response(JSON.stringify({ answer: 'Уточните даты.' }), { status: 200 });
  }) as typeof fetch;
  assert.deepEqual(await requestChat(body, { fetchImpl, timeoutMs: 100 }), { answer: 'Уточните даты.' });
});
test('bounds a connection that never returns and aborts its signal', async () => {
  let signal: AbortSignal | undefined;
  const fetchImpl = ((_url, init) => { signal = init?.signal as AbortSignal; return new Promise(() => {}); }) as typeof fetch;
  await assert.rejects(requestChat({ action: 'message' }, { fetchImpl, timeoutMs: 15 }), /Ответ задерживается/);
  assert.equal(signal?.aborted, true);
});
test('also bounds a stalled JSON body after headers have arrived', async () => {
  const fetchImpl = (async () => ({ ok: true, json: () => new Promise(() => {}) })) as unknown as typeof fetch;
  await assert.rejects(requestChat({ action: 'history' }, { fetchImpl, timeoutMs: 15 }), /Ответ задерживается/);
});
test('keeps the server busy error so a pending turn is not silently retried', async () => {
  const fetchImpl = (async () => new Response(JSON.stringify({ error: 'Дождитесь предыдущего ответа.' }), { status: 409 })) as typeof fetch;
  await assert.rejects(requestChat({ action: 'message', requestId: 'same-request' }, { fetchImpl, timeoutMs: 100 }), /Дождитесь предыдущего/);
});
