const DRAFT_STORAGE_KEY = 'finvexa_demat_draft_v1';
const DB_NAME = 'finvexa_demat_draft_db';
const STORE_NAME = 'drafts';
const DOCS_KEY = 'documents_v1';

/**
 * Synchronously load saved non-file Open Demat form draft from sessionStorage
 * (persists across accidental back navigation & refresh, clears when tab/browser closes).
 */
export function loadDematDraft() {
  try {
    const raw = window.sessionStorage.getItem(DRAFT_STORAGE_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

/**
 * Synchronously save non-file Open Demat form draft to sessionStorage.
 */
export function saveDematDraft(draft) {
  try {
    window.sessionStorage.setItem(DRAFT_STORAGE_KEY, JSON.stringify(draft));
  } catch {
    // Ignore storage quota or private-browsing errors
  }
}

function openDraftDb() {
  return new Promise((resolve, reject) => {
    if (typeof window === 'undefined' || !window.indexedDB) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = window.indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('IndexedDB open error'));
  });
}

/**
 * Asynchronously load saved KYC document uploads from IndexedDB
 * only if an active session draft exists in sessionStorage.
 */
export async function loadDematDraftDocuments() {
  try {
    const hasActiveSession = Boolean(window.sessionStorage.getItem(DRAFT_STORAGE_KEY));
    if (!hasActiveSession) {
      // Previous tab/browser session ended; clear any leftover documents
      await clearDematDraftDocumentsOnly();
      return null;
    }
    const db = await openDraftDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(DOCS_KEY);
      req.onsuccess = () => {
        db.close();
        resolve(req.result && typeof req.result === 'object' ? req.result : null);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    });
  } catch {
    return null;
  }
}

/**
 * Asynchronously persist KYC document uploads to IndexedDB.
 */
export async function saveDematDraftDocuments(documents) {
  try {
    const db = await openDraftDb();
    await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(documents, DOCS_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // Non-blocking
  }
}

async function clearDematDraftDocumentsOnly() {
  try {
    const db = await openDraftDb();
    await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.delete(DOCS_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    });
  } catch {
    // Non-blocking
  }
}

/**
 * Clear all saved Open Demat draft data (sessionStorage + IndexedDB).
 */
export async function clearDematDraft() {
  try {
    window.sessionStorage.removeItem(DRAFT_STORAGE_KEY);
  } catch {
    // Non-blocking
  }
  await clearDematDraftDocumentsOnly();
}
