// src/db/crud.ts (建議建立這個檔案)
// 用來確保新增資料時格式無誤，並同時寫入同步佇列
import { getDb } from './index';
import * as Crypto from 'expo-crypto'; // 用來產生 UUID

/**
 * 通用新增函式：同時寫入「業務表」與「同步佇列」
 */
export const insertWithSync = async (tableName: string, data: any) => {
  const now = Date.now();
  const uuid = Crypto.randomUUID(); // 產生前端 UUID
  
  // 準備要寫入業務表的資料 (補上同步欄位)
  const record = {
    ...data,
    id: uuid,
    created_at: now,
    updated_at: now,
    is_deleted: 0
  };

  // 準備要寫入佇列的資料 (Payload)
  const queuePayload = JSON.stringify(record);

  const db = getDb();

  try {
    // 🔥 重點：一定要用 Transaction 包起來，確保兩邊同時成功
    await db.withTransactionAsync(async () => {
      
      // 1. 寫入業務表 (例如 recipes)
      const columns = Object.keys(record).join(',');
      const placeholders = Object.keys(record).map(() => '?').join(',');
      const values = Object.values(record);
      
      await db.runAsync(
        `INSERT INTO ${tableName} (${columns}) VALUES (${placeholders})`,
        values as any[]
      );

      // 2. 寫入同步佇列 (sync_queue)
      await db.runAsync(
        `INSERT INTO sync_queue (id, table_name, row_id, operation_type, payload, timestamp, sync_status) 
         VALUES (?, ?, ?, ?, ?, ?, ?)`,
        [Crypto.randomUUID(), tableName, uuid, 'INSERT', queuePayload, now, 0] // 0 = 待推
      );
    });

    console.log(`✅ 成功新增 ${tableName} 並加入同步佇列！ID: ${uuid}`);
    return uuid;

  } catch (error) {
    console.error(`❌ 新增失敗:`, error);
    throw error;
  }
};



