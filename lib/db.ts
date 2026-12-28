import { openDB, type DBSchema } from 'idb';

export type DraftItem = {
  id: string;
  text: string;
  imageName?: string;
  imageType?: string;
  imageData?: string;
  createdAt: number;
  updatedAt: number;
};

interface DraftDB extends DBSchema {
  drafts: { key: string; value: DraftItem; indexes: { 'by-updated': number } };
}

const DB_NAME = 'line-oa-message-preparer';
const STORE = 'drafts';

function database() {
  return openDB<DraftDB>(DB_NAME, 1, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORE)) {
        const store = db.createObjectStore(STORE, { keyPath: 'id' });
        store.createIndex('by-updated', 'updatedAt');
      }
    },
  });
}

export async function getDrafts(): Promise<DraftItem[]> {
  const db = await database();
  const items = await db.getAll(STORE);
  return items.sort((a, b) => a.createdAt - b.createdAt);
}

export async function saveDraft(item: DraftItem): Promise<void> {
  const db = await database();
  await db.put(STORE, item);
}

export async function deleteDraft(id: string): Promise<void> {
  const db = await database();
  await db.delete(STORE, id);
}

export async function replaceAllDrafts(items: DraftItem[]): Promise<void> {
  const db = await database();
  const tx = db.transaction(STORE, 'readwrite');
  await tx.store.clear();
  for (const item of items) await tx.store.put(item);
  await tx.done;
}
