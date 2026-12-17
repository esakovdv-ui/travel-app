/** Bound the whole request, including a stalled response body. Retries keep the caller's requestId. */
export async function requestChat(body: object, options: { timeoutMs?: number; fetchImpl?: typeof fetch } = {}) {
  const action = (body as { action?: string }).action;
  const timeoutMs = options.timeoutMs ?? (action === 'message' ? 150_000 : 25_000);
  const controller = new AbortController();
  let timer: ReturnType<typeof setTimeout>;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => {
      reject(new Error('Ответ задерживается. Ваш текст сохранён в поле. Попробуйте повторить чуть позже.'));
      controller.abort();
    }, timeoutMs);
  });
  try {
    return await Promise.race([
      (async () => {
        const response = await (options.fetchImpl ?? fetch)('/putesha/api/chat', {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body), signal: controller.signal,
        });
        const result = await response.json().catch(() => { throw new Error('Не удалось связаться с Путешей. Попробуйте ещё раз.'); });
        if (!response.ok) throw new Error(result.error || 'Не получилось получить ответ. Попробуйте ещё раз.');
        return result;
      })(),
      timeout,
    ]);
  } finally { clearTimeout(timer!); }
}
