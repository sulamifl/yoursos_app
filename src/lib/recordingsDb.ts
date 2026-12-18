export type RecordingKind = "video" | "audio" | "voice-sample";

export interface RecordingEntry {
  id: string;
  kind: RecordingKind;
  createdAt: number;
  durationMs: number;
  mimeType: string;
  size: number;
  blob: Blob;
  label?: string;
  transcript?: string;
}

const DB_NAME = "yoursos_db";
const DB_VERSION = 1;
const STORE = "recordings";

let dbPromise: Promise<IDBDatabase> | null = null;

function openDb(): Promise<IDBDatabase> {
  if (!("indexedDB" in window)) {
    return Promise.reject(new Error("IndexedDB не поддерживается браузером"));
  }
  if (dbPromise) return dbPromise;
  dbPromise = new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: "id" });
        store.createIndex("createdAt", "createdAt", { unique: false });
      }
    };
    request.onsuccess = () => {
      const db = request.result;
      db.onversionchange = () => {
        db.close();
        dbPromise = null;
      };
      resolve(db);
    };
    request.onerror = () => {
      dbPromise = null;
      reject(request.error ?? new Error("Не удалось открыть хранилище записей"));
    };
  });
  return dbPromise;
}

function tx<T>(
  mode: IDBTransactionMode,
  run: (store: IDBObjectStore) => IDBRequest<T> | null,
): Promise<T | null> {
  return openDb().then(
    (db) =>
      new Promise<T | null>((resolve, reject) => {
        const transaction = db.transaction(STORE, mode);
        const store = transaction.objectStore(STORE);
        let request: IDBRequest<T> | null = null;
        try {
          request = run(store);
        } catch (error) {
          reject(error);
          return;
        }
        transaction.oncomplete = () => resolve(request ? request.result : null);
        transaction.onerror = () => reject(transaction.error ?? new Error("Ошибка хранилища"));
        transaction.onabort = () => reject(transaction.error ?? new Error("Операция отменена"));
      }),
  );
}

export async function saveRecording(entry: Omit<RecordingEntry, "id"> & { id?: string }): Promise<RecordingEntry> {
  const full: RecordingEntry = {
    ...entry,
    id: entry.id ?? `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
  };
  await tx("readwrite", (store) => store.put(full));
  return full;
}

export async function getRecordings(): Promise<RecordingEntry[]> {
  const result = await tx<RecordingEntry[]>("readonly", (store) => store.getAll());
  return (result ?? []).sort((a, b) => b.createdAt - a.createdAt);
}

export async function deleteRecording(id: string): Promise<void> {
  await tx("readwrite", (store) => store.delete(id));
}

export async function clearRecordings(): Promise<void> {
  await tx("readwrite", (store) => store.clear());
}
