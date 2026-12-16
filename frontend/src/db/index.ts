import { DEV_MODE } from '../config/devMode';
// src/db/index.ts

import * as SQLite from 'expo-sqlite';
import * as FileSystem from 'expo-file-system/legacy';
import { APP_SCHEMA } from './schema'; // Schema statements
import { seedDatabase } from './seed';

const DB_NAME = DEV_MODE ? 'larder_showcase.db' : 'master_project_v2.db';
const SQLITE_DIR = `${FileSystem.documentDirectory}SQLite`;
const DB_PATH = `${SQLITE_DIR}/${DB_NAME}`;

let db: SQLite.SQLiteDatabase | null = null;

/**
 * Local showcase mode creates a fresh SQLite database from APP_SCHEMA and seed.ts.
 * The original prebuilt project database is intentionally excluded.
 */
async function ensurePreloadedDatabase() {
  const info = await FileSystem.getInfoAsync(DB_PATH);
  if (!info.exists) {
    await FileSystem.makeDirectoryAsync(SQLITE_DIR, { intermediates: true });
  }
}

/**
 * Open DB (after the prebuilt copy is available).
 */
function openDatabase(): SQLite.SQLiteDatabase {
  if (!db) {
    db = SQLite.openDatabaseSync(DB_NAME);
  }
  return db;
}

/**
 * Initialize DB: ensure file exists, create tables if missing, seed if empty.
 * If prebuilt DB already has data, seedDatabase will skip (count > 0).
 */
let initializing: Promise<void> | undefined;
export function initializeDatabase() {
  return initializing ??= prepareDatabase().catch(error => {
    initializing = undefined;
    throw error;
  });
}

async function prepareDatabase() {
  console.log('[DB] Initializing local catalogue...');

  try {
    await ensurePreloadedDatabase();
    const database = openDatabase();

    await database.execAsync('PRAGMA busy_timeout = 5000');
    await database.withTransactionAsync(async () => {
      for (const query of APP_SCHEMA) {
        await database.execAsync(query);
      }
    });
    console.log('[DB] Tables ensured');

    await seedDatabase(database); // seedDatabase will skip if data exists
  } catch (error) {
    console.error('[DB] Database init failed:', error);
    throw error;
  }
};

/**
 * Get initialized DB instance. Call initializeDatabase() first at app start.
 */
export const getDb = (): SQLite.SQLiteDatabase => {
  if (!db) {
    throw new Error(
      'Database not initialized. Call initializeDatabase() first.'
    );
  }
  return db;
};

export default getDb;
