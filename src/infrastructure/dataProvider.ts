import { IDataRepositories } from '../core/repositories';
import { createHttpDataRepositories } from './http/httpDataProvider';
import { createSqliteRepositories } from './sqlite';
import { SqliteEngine } from './sqlite/sqliteEngine';

export type StorageDriver = 'sqlite' | 'http';

export async function createDataRepositories(
  explicitDriver?: StorageDriver
): Promise<IDataRepositories> {
  const envDriver =
    typeof import.meta !== 'undefined' && import.meta.env?.VITE_STORAGE_DRIVER === 'http'
      ? 'http'
      : 'sqlite';
  const driver = explicitDriver ?? envDriver;

  if (driver === 'http') {
    const baseUrl =
      typeof import.meta !== 'undefined' && import.meta.env?.VITE_API_BASE_URL
        ? String(import.meta.env.VITE_API_BASE_URL)
        : '/api/v1';
    return createHttpDataRepositories(baseUrl);
  }

  const engine = await SqliteEngine.create();
  return createSqliteRepositories(engine);
}
