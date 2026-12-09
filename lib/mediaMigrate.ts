// One-time migration of media left in the old per-browser IndexedDB store
// (vodou-media / assets, used before media moved server-side) into the
// server store via POST /api/media. Browser-only. Runs once per browser,
// guarded by a localStorage flag; clears the legacy DB when everything moved.

const LEGACY_DB = "vodou-media";
const LEGACY_STORE = "assets";
const DONE_FLAG = "vodou.media.migrated.v1";

interface LegacyRecord {
  id: string;
  type: "image" | "video" | "audio";
  blob: Blob;
  mimeType: string;
  prompt: string;
  createdAt: number;
}

function openLegacy(): Promise<IDBDatabase | null> {
  return new Promise((resolve) => {
    // Open without a version so we attach to the existing DB. If it does not
    // exist, this creates an empty one (no object stores) — we detect that
    // below and treat it as "nothing to migrate".
    const req = indexedDB.open(LEGACY_DB);
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => resolve(null);
  });
}

function readLegacy(): Promise<LegacyRecord[]> {
  return new Promise((resolve) => {
    openLegacy().then((db) => {
      if (!db) {
        resolve([]);
        return;
      }
      if (!db.objectStoreNames.contains(LEGACY_STORE)) {
        db.close();
        resolve([]);
        return;
      }
      try {
        const tx = db.transaction(LEGACY_STORE, "readonly");
        const req = tx.objectStore(LEGACY_STORE).getAll();
        req.onsuccess = () => {
          db.close();
          resolve((req.result as LegacyRecord[]) ?? []);
        };
        req.onerror = () => {
          db.close();
          resolve([]);
        };
      } catch {
        db.close();
        resolve([]);
      }
    });
  });
}

function blobToDataUrl(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const fr = new FileReader();
    fr.onload = () => resolve(fr.result as string);
    fr.onerror = () => reject(fr.error ?? new Error("Could not read blob."));
    fr.readAsDataURL(blob);
  });
}

/**
 * Move any legacy IndexedDB media to the server. Returns the number migrated.
 * Safe to call on every mount: it no-ops once the flag is set.
 */
export async function migrateLegacyMedia(): Promise<number> {
  if (typeof window === "undefined" || typeof indexedDB === "undefined") return 0;
  if (localStorage.getItem(DONE_FLAG)) return 0;

  let records: LegacyRecord[] = [];
  try {
    records = await readLegacy();
  } catch {
    localStorage.setItem(DONE_FLAG, "1");
    return 0;
  }

  if (records.length === 0) {
    localStorage.setItem(DONE_FLAG, "1");
    try {
      indexedDB.deleteDatabase(LEGACY_DB);
    } catch {
      /* best effort */
    }
    return 0;
  }

  // Oldest first, so the server's createdAt order matches the original order.
  records.sort((a, b) => a.createdAt - b.createdAt);

  let migrated = 0;
  for (const r of records) {
    try {
      const dataUrl = await blobToDataUrl(r.blob);
      const res = await fetch("/api/media", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ dataUrl, type: r.type, prompt: r.prompt }),
      });
      if (res.ok) migrated += 1;
    } catch {
      // Leave this one; a later run can retry (flag not set unless all moved).
    }
  }

  if (migrated === records.length) {
    localStorage.setItem(DONE_FLAG, "1");
    try {
      indexedDB.deleteDatabase(LEGACY_DB);
    } catch {
      /* best effort */
    }
  }
  return migrated;
}
