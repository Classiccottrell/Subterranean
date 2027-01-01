import 'dotenv/config';
import { timingSafeEqual } from 'node:crypto';
import type { IncomingMessage } from 'node:http';
import type { RequestHandler } from 'express';

const password = process.env.APP_PASSWORD;
const host = process.env.HOST ?? '127.0.0.1';
if (!['127.0.0.1', '::1', 'localhost'].includes(host) && (!password || password.length < 24)) {
  throw new Error('Set APP_PASSWORD to a random secret of at least 24 characters for network access.');
}
const expected = password ? Buffer.from('app:' + password) : null;

export function authorized(req: IncomingMessage): boolean {
  const authority = req.headers.host;
  if (!authority) return false;
  if (!expected && !/^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(authority)) return false;
  if (req.headers['sec-fetch-site'] === 'cross-site') return false;
  const origin = req.headers.origin;
  if (origin) {
    try {
      if (new URL(origin).host !== authority) return false;
    } catch { return false; }
  }
  if (!expected) return true;
  const header = req.headers.authorization;
  if (!header?.startsWith('Basic ')) return false;
  const actual = Buffer.from(header.slice(6), 'base64');
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export const accessControl: RequestHandler = (req, res, next) => {
  if (authorized(req)) return next();
  res.setHeader('WWW-Authenticate', 'Basic realm="Private app", charset="UTF-8"');
  res.status(401).send('Authentication required');
};
