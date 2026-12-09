// IndexedDB-backed store for generated media (images, video, audio). Blobs are
// far too large for localStorage (where the small character/world libraries
// live), so the Media library persists them here. Browser-only.

const DB_NAME = "vodou-media";
const STORE = "assets";
const DB_VERSION = 1;

export type MediaType = "image" | "video" | "audio";

export interface MediaRecord {
  id: string;
  type: MediaType;
  blob: Blob;
  mimeType: string;
  prompt: string;
  createdAt: number;
}

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB is not available."));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: "id" });
        store.createIndex("createdAt", "createdAt");
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () =>
      reject(req.error ?? new Error("Could not open the media database."));
  });
}

export async function putMedia(rec: MediaRecord): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).put(rec);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("Could not save media."));
      tx.onabort = () => reject(tx.error ?? new Error("Saving media was aborted."));
    });
  } finally {
    db.close();
  }
}

export async function getAllMedia(): Promise<MediaRecord[]> {
  const db = await openDb();
  try {
    const all = await new Promise<MediaRecord[]>((resolve, reject) => {
      const tx = db.transaction(STORE, "readonly");
      const req = tx.objectStore(STORE).getAll();
      req.onsuccess = () => resolve((req.result as MediaRecord[]) ?? []);
      req.onerror = () => reject(req.error ?? new Error("Could not read media."));
    });
    // Newest first.
    return all.sort((a, b) => b.createdAt - a.createdAt);
  } finally {
    db.close();
  }
}

export async function deleteMedia(id: string): Promise<void> {
  const db = await openDb();
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE, "readwrite");
      tx.objectStore(STORE).delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("Could not delete media."));
    });
  } finally {
    db.close();
  }
}
