import { EventType } from "@kronos/domain";
import { postEvent } from "./api";

export type OutboxItem = {
  id: string;
  type: EventType;
  deviceTime: string;
  status: "pending" | "error";
  error?: string;
  createdAt: string;
};

const dbName = "ibega-kronos";
const storeName = "outbox";

function openDb(): Promise<IDBDatabase> {
  return new Promise((resolvePromise, reject) => {
    const request = indexedDB.open(dbName, 1);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(storeName)) {
        db.createObjectStore(storeName, { keyPath: "id" });
      }
    };
    request.onsuccess = () => resolvePromise(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function withStore<T>(
  mode: IDBTransactionMode,
  fn: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const db = await openDb();
  return new Promise((resolvePromise, reject) => {
    const tx = db.transaction(storeName, mode);
    const request = fn(tx.objectStore(storeName));
    request.onsuccess = () => resolvePromise(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function listOutbox(): Promise<OutboxItem[]> {
  return withStore("readonly", (store) => store.getAll()).then((items) =>
    items.sort((a, b) => a.createdAt.localeCompare(b.createdAt)),
  );
}

export function enqueue(item: OutboxItem) {
  return withStore("readwrite", (store) => store.put(item));
}

export function removeOutbox(id: string) {
  return withStore("readwrite", (store) => store.delete(id));
}

export async function flushOutbox(token: string) {
  const items = await listOutbox();
  for (const item of items) {
    if (item.status === "error") continue;
    try {
      await postEvent(token, item);
      await removeOutbox(item.id);
    } catch (error) {
      const status = typeof error === "object" && error && "status" in error ? Number(error.status) : 0;
      if (status >= 400 && status < 500 && status !== 401) {
        const message = error instanceof Error ? error.message : "No se pudo sincronizar.";
        await enqueue({ ...item, status: "error", error: message });
      }
      throw error;
    }
  }
}
