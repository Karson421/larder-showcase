export const APP_SCHEMA = [
  // 1. 用戶表 (User)
  // 儲存用戶基本資料與偏好
  `CREATE TABLE IF NOT EXISTS users (
    id TEXT PRIMARY KEY NOT NULL,          -- User ID (對應後端 UUID)
    name TEXT,
    email TEXT NOT NULL,
    google_identifier TEXT,
    height_cm REAL,
    weight_kg REAL,
    diet_preference TEXT,                  -- 例如 'Vegan', 'Keto'
    meal_calorie_target INTEGER,
    allergies TEXT,                        -- 建議存 JSON 字串，例如 "['Peanuts', 'Shellfish']"
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,           -- 用來跟後端比「誰更新比較新」
    is_deleted INTEGER DEFAULT 0           -- 刪除不用真的砍掉，等後端同步完再決定 (0=正常, 1=刪除)
  );`,

  // 2. 食譜表 (Recipe)
  `CREATE TABLE IF NOT EXISTS recipes (
    id TEXT PRIMARY KEY NOT NULL,
    user_id TEXT NOT NULL,                 -- 建立者 ID
    title TEXT NOT NULL,
    description TEXT,
    servings INTEGER DEFAULT 1,            -- 份量
    total_time INTEGER,                    -- 總時間 (分鐘)
    total_calories REAL,
    difficulty REAL,                       -- 難易度 (1.0 ~ 5.0, 可小數)
    is_favorite INTEGER DEFAULT 0,         -- 0=No, 1=Yes
    image_uri TEXT,                        -- 圖片路徑 (本地或 URL)
    created_at INTEGER NOT NULL,           -- 建立時間 (Timestamp)
    updated_at INTEGER NOT NULL,           -- 用來跟後端比「誰更新比較新」
    rating REAL DEFAULT 0,                 -- 使用者評分 (0.0 ~ 5.0)
    is_deleted INTEGER DEFAULT 0,          -- 刪除不用真的砍掉，等後端同步完再決定
    FOREIGN KEY (user_id) REFERENCES users(id)
  );`,

  // 3. 食材基礎表 (Ingredient)
  // 所有的基本食材資訊
  `CREATE TABLE IF NOT EXISTS ingredients (
    id TEXT PRIMARY KEY NOT NULL,
    name TEXT NOT NULL,
    category TEXT,
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,           -- 用來跟後端比「誰更新比較新」
    is_deleted INTEGER DEFAULT 0           -- 刪除不用真的砍掉，等後端同步完再決定
  );`,

  // 4. 食譜食材關聯表 (RecipeIngredient)
  // 記錄某個食譜需要多少什麼食材
  `CREATE TABLE IF NOT EXISTS recipe_ingredients (
    id TEXT PRIMARY KEY NOT NULL,
    recipe_id TEXT NOT NULL,
    ingredient_id TEXT NOT NULL,
    quantity REAL NOT NULL,
    unit TEXT,                             -- 例如 'g', 'ml', 'cup'
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,           -- 用來跟後端比「誰更新比較新」
    is_deleted INTEGER DEFAULT 0,          -- 刪除不用真的砍掉，等後端同步完再決定
    FOREIGN KEY (recipe_id) REFERENCES recipes(id),
    FOREIGN KEY (ingredient_id) REFERENCES ingredients(id)
  );`,

  // 5. 食譜步驟表 (RecipeStep)
  `CREATE TABLE IF NOT EXISTS recipe_steps (
    id TEXT PRIMARY KEY NOT NULL,
    recipe_id TEXT NOT NULL,
    step_number INTEGER NOT NULL,
    description TEXT,
    step_minutes INTEGER,                  -- 該步驟所需時間
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,           -- 用來跟後端比「誰更新比較新」
    is_deleted INTEGER DEFAULT 0,          -- 刪除不用真的砍掉，等後端同步完再決定
    FOREIGN KEY (recipe_id) REFERENCES recipes(id)
  );`,

  // 6. 行事曆/排程表 (ScheduledRecipe)
  `CREATE TABLE IF NOT EXISTS scheduled_recipes (
    id TEXT PRIMARY KEY NOT NULL,
    user_id TEXT NOT NULL,
    recipe_id TEXT NOT NULL,
    date TEXT NOT NULL,                    -- ISO8601 字串 "2023-10-27" 或 Timestamp
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,           -- 用來跟後端比「誰更新比較新」
    is_deleted INTEGER DEFAULT 0,          -- 刪除不用真的砍掉，等後端同步完再決定
    FOREIGN KEY (recipe_id) REFERENCES recipes(id)
  );`,

  // 7. 購物車/庫存項目表 (ShoppingItems)
  // 這是您的核心業務表：支援掃描庫存與扣除邏輯
  `CREATE TABLE IF NOT EXISTS shopping_items (
    id TEXT PRIMARY KEY NOT NULL,
    user_id TEXT NOT NULL,
    ingredient_id TEXT,                    -- 關聯到食材
    quantity REAL NOT NULL,
    unit TEXT,
    is_purchased INTEGER DEFAULT 0,        -- 0=待買, 1=已買(變庫存)
    created_at INTEGER NOT NULL,
    updated_at INTEGER NOT NULL,           -- 用來跟後端比「誰更新比較新」
    is_deleted INTEGER DEFAULT 0,          -- 刪除不用真的砍掉，等後端同步完再決定。
    FOREIGN KEY (user_id) REFERENCES users(id),
    FOREIGN KEY (ingredient_id) REFERENCES ingredients(id)
  );`,
    
  //8. 飲食偏好字典表 (DietaryPreference)
  // 儲存 UI 上的選項: 'Vegan', 'Keto' 等
  `CREATE TABLE IF NOT EXISTS dietary_preferences (
    id INTEGER PRIMARY KEY NOT NULL,        -- 內建整數主鍵 (1,2,3...)
    name TEXT NOT NULL UNIQUE               -- 例如 'Vegan', 'Keto'
  );`,

  //9. 偏好排除名稱表 (PreferenceExcludedNames)
  // 定義：哪個偏好 (preference_id) 需要排除哪個【食材名稱字串】。
`CREATE TABLE IF NOT EXISTS preference_excluded_names (
  id TEXT PRIMARY KEY NOT NULL,             --(對應後端 UUID)
  preference_id INTEGER NOT NULL,           -- 關聯到 dietary_preferences(id)
  excluded_ingredient TEXT NOT NULL,        -- 要排除的食材名稱字串 (例如 '牛奶', '雞肉', '砂糖')
  UNIQUE(preference_id, excluded_ingredient),
  FOREIGN KEY (preference_id) REFERENCES dietary_preferences(id)
);`,


  // ==========================================
  // 🔥 核心同步引擎：操作日誌表 (Sync Queue)
  // ==========================================
  `CREATE TABLE IF NOT EXISTS sync_queue (
    id TEXT PRIMARY KEY NOT NULL,          -- 佇列紀錄本身的 ID
    table_name TEXT NOT NULL,              -- 被修改的表名 (e.g., 'recipes')
    row_id TEXT NOT NULL,                  -- 被修改的資料 ID
    operation_type TEXT NOT NULL,          -- 'INSERT', 'UPDATE', 'DELETE'
    payload TEXT,                          -- 變更內容 (JSON String)
    timestamp INTEGER NOT NULL,            -- 操作發生時間 (用於排序)
    sync_status INTEGER DEFAULT 0          -- 知道哪些資料要「推到後端」 (0=待推, 1=已推)
  );`
];
