import { createServer } from 'node:http';
import { createApi } from './app.js';
import { hashPassword } from './auth.js';

const port = Number(process.env.PORT ?? 3000);
const passwordHash = process.env.ADMIN_PASSWORD_HASH;
const apiPromise = passwordHash ? Promise.resolve(createApi({ username: process.env.ADMIN_USERNAME ?? 'admin', passwordHash })) : hashPassword(process.env.ADMIN_PASSWORD ?? 'change-me').then((hash) => createApi({ username: process.env.ADMIN_USERNAME ?? 'admin', passwordHash: hash }));
const server = createServer(async (request, response) => {
  const chunks: Buffer[] = [];
  for await (const chunk of request) chunks.push(Buffer.from(chunk));
  const body = Buffer.concat(chunks);
  const headers = new Headers();
  for (const [key, value] of Object.entries(request.headers)) if (value) headers.set(key, Array.isArray(value) ? value.join(',') : value);
  const api = await apiPromise;
  const result = await api(new Request(`http://localhost${request.url ?? '/'}`, { method: request.method, headers, body: body.length ? body : undefined }));
  response.writeHead(result.status, Object.fromEntries(result.headers.entries()));
  response.end(Buffer.from(await result.arrayBuffer()));
});
server.listen(port, '0.0.0.0', () => console.log(`API listening on ${port}`));
