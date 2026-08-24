import { createServer } from 'node:http';

const server = createServer((_request, response) => {
  response.writeHead(200, { 'content-type': 'application/json' });
  response.end(JSON.stringify({ status: 'ok', worker: 'ready' }));
});

server.listen(Number(process.env.WORKER_HEALTH_PORT ?? 3001), '0.0.0.0', () => {
  console.log(`Worker health endpoint listening on ${process.env.WORKER_HEALTH_PORT ?? 3001}`);
});
