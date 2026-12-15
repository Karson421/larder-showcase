# 数据库文件位置说明

## 数据库文件信息

### 文件名
`master_project_v2.db`

### 数据库类型
SQLite（使用 expo-sqlite）

## Android 虚拟机中的位置

### 完整路径
```
/data/data/<应用包名>/files/SQLite/master_project_v2.db
```

### 路径组成
- `/data/data/`：Android 应用私有数据目录
- `<应用包名>`：你的应用包名（例如：`com.larder.app`）
- `/files/`：应用文件目录
- `SQLite/`：SQLite 数据库子目录
- `master_project_v2.db`：数据库文件名

### 实际示例
如果你的应用包名是 `com.larder.app`，完整路径为：
```
/data/data/com.larder.app/files/SQLite/master_project_v2.db
```

## 如何查看数据库文件

### 方法 1：使用 ADB 命令（推荐）

#### 步骤 1：连接设备
```bash
# 查看连接的设备
adb devices

# 如果使用 Android 虚拟机，确保虚拟机正在运行
```

#### 步骤 2：进入设备 Shell
```bash
adb shell
```

#### 步骤 3：查找数据库文件
```bash
# 查找应用包名（如果不知道）
pm list packages | grep larder

# 进入应用数据目录（替换为实际包名）
cd /data/data/com.larder.app/files/SQLite/

# 查看文件
ls -la

# 查看数据库文件信息
ls -lh master_project_v2.db
```

#### 步骤 4：导出数据库文件到电脑
```bash
# 退出 shell（输入 exit 或按 Ctrl+D）
exit

# 从设备导出数据库到电脑当前目录
adb pull /data/data/com.larder.app/files/SQLite/master_project_v2.db ./

# 或者导出到指定位置
adb pull /data/data/com.larder.app/files/SQLite/master_project_v2.db ~/Desktop/
```

### 方法 2：使用 Android Studio Database Inspector

#### 步骤
1. 在 Android Studio 中运行应用
2. 点击 `View` → `Tool Windows` → `App Inspection`
3. 选择 `Database Inspector` 选项卡
4. 选择你的应用和数据库文件
5. 可以直接查看和编辑数据，无需导出

### 方法 3：在代码中打印路径

在 `frontend/src/db/index.ts` 中添加：
```typescript
import * as FileSystem from 'expo-file-system';

// 在 initializeDatabase 函数中添加
console.log('数据库路径:', DB_PATH);
console.log('文档目录:', FileSystem.documentDirectory);
```

运行应用后，在控制台查看实际路径。

## 导入的食谱存储位置

### 数据流程
1. **前端调用后端 API**：`POST /api/recipes/import-url`
2. **后端处理并返回**：返回导入的食谱数据
3. **前端保存到本地数据库**：调用 `saveImportedRecipe()` 函数
4. **数据存储位置**：`master_project_v2.db` 文件中的以下表：
   - `recipes`：食谱主表
   - `recipe_ingredients`：食谱食材关联表
   - `recipe_steps`：食谱步骤表
   - `ingredients`：食材表（如果不存在则创建）
   - `sync_queue`：同步队列表

### 查看导入的食谱

#### 使用 SQLite 命令行工具
```bash
# 导出数据库后，使用 sqlite3 查看
sqlite3 master_project_v2.db

# 查看所有食谱
SELECT * FROM recipes WHERE is_deleted = 0;

# 查看特定食谱的食材
SELECT r.title, i.name, ri.quantity, ri.unit
FROM recipes r
JOIN recipe_ingredients ri ON r.id = ri.recipe_id
JOIN ingredients i ON ri.ingredient_id = i.id
WHERE r.id = '你的食谱ID';

# 查看特定食谱的步骤
SELECT step_number, description
FROM recipe_steps
WHERE recipe_id = '你的食谱ID'
ORDER BY step_number;
```

#### 使用图形化工具
- **DB Browser for SQLite**：https://sqlitebrowser.org/
- **SQLiteStudio**：https://sqlitestudio.pl/
- **VS Code 扩展**：SQLite Viewer

## 注意事项

### 1. 权限问题
- `/data/data/` 目录是应用私有目录，需要 root 权限才能直接访问
- 使用 ADB 时，如果应用在调试模式下运行，通常可以访问

### 2. 数据持久化
- 数据库文件存储在应用私有目录，卸载应用时会删除
- 如果需要备份，使用 ADB pull 导出

### 3. 开发 vs 生产
- 开发环境：数据库在虚拟机/设备的应用目录
- 生产环境：同样在应用目录，但用户无法直接访问

### 4. 多设备同步
- 当前实现：数据存储在本地数据库
- 后端 API 已实现同步功能（`sync_queue` 表），可以用于多设备同步

## 快速检查命令

```bash
# 一键导出数据库（替换包名）
adb pull /data/data/com.larder.app/files/SQLite/master_project_v2.db ./master_project_v2.db

# 查看数据库大小
adb shell "du -h /data/data/com.larder.app/files/SQLite/master_project_v2.db"

# 查看最近导入的食谱（需要先导出数据库）
sqlite3 master_project_v2.db "SELECT id, title, created_at FROM recipes WHERE is_deleted = 0 ORDER BY created_at DESC LIMIT 10;"
```

