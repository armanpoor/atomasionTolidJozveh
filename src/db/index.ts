import fs from 'node:fs';
import path from 'node:path';
import { drizzle } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import * as schema from './schema.ts';

declare global {
  var _postgresPool: Pool | undefined;
  var _sqlCircuitBroken: boolean | undefined;
  var _sqlCircuitBrokenReason: string | undefined;
}

export const markSqlUnavailable = (reason: string): void => {
  if (!global._sqlCircuitBroken) {
    global._sqlCircuitBroken = true;
    global._sqlCircuitBrokenReason = reason;
    console.warn(`[AI Studio SQL] SQL database marked unavailable (${reason}) — operating in in-memory mode.`);
  }
};

export const resetSqlCircuit = (): void => {
  global._sqlCircuitBroken = false;
  global._sqlCircuitBrokenReason = undefined;
};

export const isSqlConnectionError = (err: unknown): boolean => {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const code = (err as { code?: string; errno?: number } | null)?.code || '';
  const cause = (err as { cause?: unknown } | null)?.cause;
  const causeMsg = cause instanceof Error ? cause.message : String(cause ?? '');
  const causeCode = (cause as { code?: string; errno?: number } | null)?.code || '';

  return (
    code === 'ENOENT' ||
    causeCode === 'ENOENT' ||
    code === 'ECONNREFUSED' ||
    causeCode === 'ECONNREFUSED' ||
    code === 'ECONNRESET' ||
    causeCode === 'ECONNRESET' ||
    code === 'EPIPE' ||
    causeCode === 'EPIPE' ||
    /connect ENOENT/i.test(msg) ||
    /connect ENOENT/i.test(causeMsg) ||
    /Connection terminated unexpectedly/i.test(msg) ||
    /Connection terminated unexpectedly/i.test(causeMsg) ||
    /Client has encountered a connection error/i.test(msg) ||
    /Client has encountered a connection error/i.test(causeMsg) ||
    /ECONNREFUSED|ETIMEDOUT|EHOSTUNREACH/i.test(msg) ||
    /ECONNREFUSED|ETIMEDOUT|EHOSTUNREACH/i.test(causeMsg) ||
    /password authentication failed/i.test(msg) ||
    /password authentication failed/i.test(causeMsg) ||
    /Not authorized to access instance/i.test(msg) ||
    /Not authorized to access instance/i.test(causeMsg) ||
    code === '57P01' ||
    code === '57P02' ||
    code === '57P03'
  );
};

export const isSqlConfigured = (): boolean => {
  if (global._sqlCircuitBroken) {
    return false;
  }
  if (process.env.SQL_FORCE_IN_MEMORY === 'true') {
    return false;
  }
  const hasRequiredVars = Boolean(
    process.env.SQL_HOST &&
      process.env.SQL_USER &&
      process.env.SQL_PASSWORD &&
      process.env.SQL_DB_NAME
  );
  if (!hasRequiredVars) {
    return false;
  }

  const host = process.env.SQL_HOST!;
  if (host.startsWith('/')) {
    try {
      if (!fs.existsSync(host)) {
        return false;
      }
      const stat = fs.statSync(host);
      if (stat.isDirectory()) {
        const socketPath = path.join(host, '.s.PGSQL.5432');
        if (!fs.existsSync(socketPath)) {
          return false;
        }
      }
    } catch {
      return false;
    }
  }

  return true;
};

export const isBenignIdlePoolDisconnect = (err: unknown): boolean => {
  const msg = err instanceof Error ? err.message : String(err ?? '');
  const code = (err as { code?: string } | null)?.code || '';
  return (
    /Connection terminated unexpectedly/i.test(msg) ||
    /terminating connection due to administrator command/i.test(msg) ||
    /Client has encountered a connection error and is not queryable/i.test(msg) ||
    /ECONNRESET|EPIPE|ETIMEDOUT/i.test(msg) ||
    code === '57P01' ||
    code === '57P02' ||
    code === '57P03' ||
    code === 'ECONNRESET'
  );
};

export const createPool = (): Pool | null => {
  if (!isSqlConfigured()) {
    return null;
  }
  if (!global._postgresPool) {
    global._postgresPool = new Pool({
      host: process.env.SQL_HOST,
      user: process.env.SQL_USER,
      password: process.env.SQL_PASSWORD,
      database: process.env.SQL_DB_NAME,
      max: 10,
      idleTimeoutMillis: 20000,
      connectionTimeoutMillis: 15000,
      keepAlive: true,
      keepAliveInitialDelayMillis: 10000,
      allowExitOnIdle: true,
    });

    global._postgresPool.on('error', (err) => {
      if (isBenignIdlePoolDisconnect(err)) {
        // Cloud SQL Developer edition scales to zero or recycles idle TCP sockets;
        // pg.Pool automatically evicts the closed idle client and reconnects on next query.
        return;
      }
      if (isSqlConnectionError(err)) {
        markSqlUnavailable(err instanceof Error ? err.message : String(err));
        return;
      }
      console.warn('[SQL Pool] Non-fatal idle client warning:', err instanceof Error ? err.message : String(err));
    });
  }
  return global._postgresPool;
};

type DrizzleDb = ReturnType<typeof drizzle<typeof schema>>;

function createMockDbProxy(): DrizzleDb {
  const noOp = {
    findMany: async () => [],
    findFirst: async () => null,
    findUnique: async () => null,
    create: async (d: { data?: unknown }) => d?.data ?? {},
    update: async (d: { data?: unknown }) => d?.data ?? {},
    delete: async () => ({}),
  };
  return new Proxy(
    {},
    {
      get: (_, prop) =>
        prop === 'query' ? new Proxy({}, { get: () => noOp }) : async () => [],
    }
  ) as unknown as DrizzleDb;
}

let db: DrizzleDb;
try {
  const pool = createPool();
  if (pool) {
    db = drizzle(pool, { schema });
  } else {
    console.warn('[AI Studio] SQL database not configured or socket unavailable — using in-memory repository store');
    db = createMockDbProxy();
  }
} catch {
  console.warn('[AI Studio] Database not connected — using mock');
  db = createMockDbProxy();
}

export { db };
