import { describe, expect, it } from 'vitest';
import { validate } from './environment.js';

const valid = { DATABASE_URL: 'postgresql://u:p@localhost:5432/db' };

describe('validate', () => {
  it('reads the database url and applies defaults', () => {
    const env = validate(valid);

    expect(env.DATABASE_URL).toBe(valid.DATABASE_URL);
    expect(env.DIRECT_URL).toBeUndefined();
    expect(env.PORT).toBe(3000);
    expect(env.CORS_ORIGIN).toBe('http://localhost:3001');
  });

  it('accepts a Neon connection string', () => {
    const url =
      'postgresql://neondb_owner:secret@ep-quiet-sky-123456-pooler.us-east-2.aws.neon.tech/neondb?sslmode=require&channel_binding=require';

    expect(validate({ DATABASE_URL: url }).DATABASE_URL).toBe(url);
  });

  it('reads optional values when set, and turns the port into a number', () => {
    const env = validate({
      ...valid,
      DIRECT_URL: 'postgresql://u:p@localhost:5432/direct',
      PORT: '4000',
      CORS_ORIGIN: 'https://app.example.com',
    });

    expect(env.DIRECT_URL).toBe('postgresql://u:p@localhost:5432/direct');
    expect(env.PORT).toBe(4000);
    expect(env.CORS_ORIGIN).toBe('https://app.example.com');
  });

  it('rejects a missing or empty database url', () => {
    expect(() => validate({})).toThrow(/DATABASE_URL/);
    expect(() => validate({ DATABASE_URL: '' })).toThrow(/DATABASE_URL/);
  });

  it('lists every problem at once, by name', () => {
    expect(() => validate({ PORT: 'abc' })).toThrow(/DATABASE_URL.*PORT/);
  });

  it.each(['0', '65536', '3000.5', 'abc'])('rejects the port %s', (port) => {
    expect(() => validate({ ...valid, PORT: port })).toThrow(/PORT/);
  });

  it('reports one message per variable', () => {
    try {
      validate({ ...valid, PORT: '0.5' });
      expect.unreachable();
    } catch (error) {
      expect((error as Error).message.split('PORT')).toHaveLength(2);
    }
  });

  it('rejects a database url that is not a postgres url', () => {
    expect(() => validate({ DATABASE_URL: 'mysql://localhost/db' })).toThrow(/DATABASE_URL/);
  });

  it('never puts a secret value in the error message', () => {
    expect(() =>
      validate({ DATABASE_URL: 'mysql://user:hunter2@localhost/db', PORT: 'hunter3' }),
    ).toThrow(expect.objectContaining({ message: expect.not.stringMatching(/hunter/) }));
  });
});
