import type { FastifyRequest } from 'fastify';

export function getUserId(request: Pick<FastifyRequest, 'accessTokenPayload'>) {
  if (!request.accessTokenPayload) {
    throw new Error('getUserId requires the app.authenticate preHandler');
  }

  return request.accessTokenPayload.sub;
}
