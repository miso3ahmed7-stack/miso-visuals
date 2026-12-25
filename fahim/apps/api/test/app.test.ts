import { expect, test } from 'vitest';
import { ErrorResponse, HealthResponse } from '@fahim/contracts';
import { buildApp } from '../src/app.ts';
import { readConfig } from '../src/config.ts';

const database = (up: boolean) => ({ isUp: async () => up, close: async () => {} });
const env = { POSTGRES_USER: 'u', POSTGRES_DB: 'd', POSTGRES_PASSWORD: 'x'.repeat(20), POSTGRES_PORT: '5433', API_PORT: '4000' };

test('health is ok while the database answers', async () => {
  const res = await buildApp(database(true)).inject('/api/v1/health');
  expect(res.statusCode).toBe(200);
  expect(HealthResponse.parse(res.json())).toEqual({ status: 'ok', database: 'up', aiProvider: 'mock' });
});

test('health says so when the database is down', async () => {
  const res = await buildApp(database(false)).inject('/api/v1/health');
  expect(res.statusCode).toBe(503);
  expect(HealthResponse.parse(res.json()).database).toBe('down');
});

test('an unknown address answers in the shared error shape', async () => {
  const res = await buildApp(database(true)).inject('/api/v1/nothing');
  expect(res.statusCode).toBe(404);
  expect(ErrorResponse.parse(res.json()).error.code).toBe('not_found');
});

test('an unexpected failure does not leak its details', async () => {
  const app = buildApp({ isUp: () => Promise.reject(new Error('secret detail')), close: async () => {} });
  const res = await app.inject('/api/v1/health');
  expect(res.statusCode).toBe(500);
  expect(res.body).not.toContain('secret detail');
});

test('settings are checked, and a bad value is named but not printed', () => {
  expect(readConfig(env).api).toEqual({ host: '127.0.0.1', port: 4000 });
  expect(() => readConfig({ ...env, POSTGRES_PASSWORD: 'short' })).toThrow('POSTGRES_PASSWORD');
  expect(() => readConfig({ ...env, POSTGRES_PASSWORD: 'short' })).not.toThrow('short.');
});
