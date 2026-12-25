import { randomUUID } from 'node:crypto';
import Fastify, { type FastifyServerOptions } from 'fastify';
import type { ErrorResponse, HealthResponse } from '@fahim/contracts';
import type { Database } from './database.ts';

const INTERNAL = { code: 'internal', message: 'حصلت مشكلة عندنا. جرّب تاني.' };
const BAD_REQUEST = { code: 'bad_request', message: 'الطلب ناقص أو مش مفهوم.' };
const MESSAGES: Record<number, typeof INTERNAL> = {
  404: { code: 'not_found', message: 'الصفحة أو البيانات دي مش موجودة.' },
  413: { code: 'too_large', message: 'البيانات أكبر من المسموح.' },
};

/** Builds the server without starting it, so tests can use it directly. */
export function buildApp(database: Database, logger: FastifyServerOptions['logger'] = false) {
  const app = Fastify({ logger, genReqId: () => randomUUID() });

  const failure = (status: number, requestId: string): ErrorResponse => {
    const known = MESSAGES[status] ?? (status < 500 ? BAD_REQUEST : INTERNAL);
    return { error: { ...known, requestId } };
  };
  app.setNotFoundHandler((request, reply) => reply.code(404).send(failure(404, request.id)));
  app.setErrorHandler((error: Error & { statusCode?: number }, request, reply) => {
    const status = error.statusCode && error.statusCode >= 400 && error.statusCode < 500 ? error.statusCode : 500;
    if (status === 500) request.log.error(error); // details go to the log, never to the browser
    return reply.code(status).send(failure(status, request.id));
  });

  app.get('/api/v1/health', async (_request, reply): Promise<HealthResponse> => {
    const up = await database.isUp();
    if (!up) reply.code(503);
    return { status: up ? 'ok' : 'degraded', database: up ? 'up' : 'down', aiProvider: 'mock' };
  });
  return app;
}
