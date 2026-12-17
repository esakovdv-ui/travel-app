// Local-only UI preview: Next runs on3116; chat and public homepage rows use existing server.
// This helper does not deploy or change the server. No keys are required.
import http from 'node:http';
import https from 'node:https';
const port = Number(process.env.PUTESHA_PREVIEW_PORT || 3117);
const nextPort = Number(process.env.PUTESHA_NEXT_PORT || 3116);
http.createServer((request, response) => {
  const chat = request.url?.split('?')[0] === '/putesha/api/chat' && request.method === 'POST';
  const rows = request.url?.startsWith('/api/thematic-rows/') && request.method === 'GET';
  const remote = chat || rows;
  const base = remote ? 'https://motrip.ru' : `http://127.0.0.1:${nextPort}`;
  const headers = { ...request.headers, host: remote ? 'motrip.ru' : `127.0.0.1:${nextPort}` };
  if (remote) {
    delete headers.authorization;
    delete headers.cookie;
    if (chat) {
      headers.origin = 'https://motrip.ru';
      const cookie = (request.headers.cookie || '').split(';').map(value => value.trim()).find(value => value.startsWith('putesha_chat='));
      if (cookie) headers.cookie = cookie;
    }
  }
  const upstream = (remote ? https : http).request(new URL(request.url || '/', base), { method: request.method, headers }, result => {
    response.writeHead(result.statusCode || 502, result.headers); result.pipe(response);
  });
  upstream.on('error', () => { if (!response.headersSent) response.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' }); response.end('Предпросмотр недоступен. Проверьте локальный Next и соединение.'); });
  request.pipe(upstream);
}).listen(port, '127.0.0.1', () => console.log(`Путеша: http://127.0.0.1:${port}/`));
