import * as SQLite from 'expo-sqlite';
import {
  dietaryPreferences,
  excludedByPreference,
} from './dietaryRestrictData';

// UUID helper that works in both Node (for scripts) and React Native
const uuid = (): string =>
  typeof globalThis?.crypto?.randomUUID === 'function'
    ? globalThis.crypto.randomUUID()
    : 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        const v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
      });

export async function seedDietaryPreferences(db: SQLite.SQLiteDatabase) {
  await db.withTransactionAsync(async () => {
    for (const pref of dietaryPreferences) {
      await db.runAsync(
        'INSERT OR IGNORE INTO dietary_preferences (id, name) VALUES (?, ?)',
        [pref.id, pref.name]
      );
    }

    for (const pref of dietaryPreferences) {
      const excludedList = excludedByPreference[pref.id] ?? [];
      for (const excluded of excludedList) {
        await db.runAsync(
          `INSERT OR IGNORE INTO preference_excluded_names (
            id, preference_id, excluded_ingredient
          ) VALUES (?, ?, ?)`,
          [uuid(), pref.id, excluded]
        );
      }
    }
  });
}

