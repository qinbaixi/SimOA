const DB_NAME = 'simoa_sqlite_store';
const STORE_NAME = 'snapshots';
const SNAPSHOT_KEY = 'main';
const META_STORE = 'meta';

function hasIndexedDb(): boolean {
  return typeof indexedDB !== 'undefined';
}

function openStore(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
      if (!db.objectStoreNames.contains(META_STORE)) {
        db.createObjectStore(META_STORE);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('无法打开本地 IndexedDB 存储'));
  });
}

export async function loadSqliteSnapshot(): Promise<{ bytes: Uint8Array; savedAt: string | null } | null> {
  if (!hasIndexedDb()) return null;
  try {
    const db = await openStore();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction([STORE_NAME, META_STORE], 'readonly');
      const snapReq = tx.objectStore(STORE_NAME).get(SNAPSHOT_KEY);
      const timeReq = tx.objectStore(META_STORE).get('savedAt');
      let bytesResult: Uint8Array | null = null;
      let timeResult: string | null = null;

      snapReq.onsuccess = () => {
        const val = snapReq.result;
        if (val instanceof Uint8Array) {
          bytesResult = val;
        } else if (val instanceof ArrayBuffer) {
          bytesResult = new Uint8Array(val);
        }
      };
      timeReq.onsuccess = () => {
        if (typeof timeReq.result === 'string') {
          timeResult = timeReq.result;
        }
      };
      tx.oncomplete = () => {
        db.close();
        resolve(bytesResult ? { bytes: bytesResult, savedAt: timeResult } : null);
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error ?? new Error('读取本地数据库快照失败'));
      };
    });
  } catch {
    return null;
  }
}

export async function saveSqliteSnapshot(bytes: Uint8Array): Promise<string | null> {
  const savedAt = new Date().toISOString();
  if (!hasIndexedDb()) return savedAt;
  try {
    const db = await openStore();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction([STORE_NAME, META_STORE], 'readwrite');
      tx.objectStore(STORE_NAME).put(new Uint8Array(bytes), SNAPSHOT_KEY);
      tx.objectStore(META_STORE).put(savedAt, 'savedAt');
      tx.oncomplete = () => {
        db.close();
        resolve(savedAt);
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error ?? new Error('保存本地数据库快照失败'));
      };
    });
  } catch {
    return savedAt;
  }
}

export async function clearSqliteSnapshot(): Promise<void> {
  if (!hasIndexedDb()) return;
  try {
    const db = await openStore();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction([STORE_NAME, META_STORE], 'readwrite');
      tx.objectStore(STORE_NAME).delete(SNAPSHOT_KEY);
      tx.objectStore(META_STORE).delete('savedAt');
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        reject(tx.error ?? new Error('清除本地数据库快照失败'));
      };
    });
  } catch {
    // Graceful no-op when storage is blocked
  }
}
