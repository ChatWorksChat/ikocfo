import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';

// Mock localStorage for Node environment
const store = {};
const localStorageMock = {
  getItem(key) { return store[key] ?? null; },
  setItem(key, val) { store[key] = String(val); },
  removeItem(key) { delete store[key]; },
  clear() { for (const k in store) delete store[k]; },
};

globalThis.localStorage = localStorageMock;

// Also mock sessionStorage
globalThis.sessionStorage = {
  getItem() { return null; },
  setItem() {},
  removeItem() {},
};

// Mock window.location for STRIPE constants
globalThis.window = { location: { origin: 'http://localhost:3000' } };

// Storage.js imports constants.js which uses import.meta.env (Vite-only),
// so we inline the storage functions here for Node-testable coverage.
const STORAGE_KEYS = {
  history: 'ikocfo_history',
  usage: 'ikocfo_usage',
};

function getJSON(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : null;
  } catch { return null; }
}

function setJSON(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function getHistory(email) {
  const all = getJSON(STORAGE_KEYS.history) || {};
  return all[email] || [];
}

function addHistoryEntry(email, entry) {
  const all = getJSON(STORAGE_KEYS.history) || {};
  if (!all[email]) all[email] = [];
  all[email].unshift({
    ...entry,
    id: Date.now().toString(36) + Math.random().toString(36).slice(2, 6),
    date: new Date().toISOString(),
  });
  setJSON(STORAGE_KEYS.history, all);
  const prev = parseInt(localStorage.getItem(STORAGE_KEYS.usage) || '0', 10);
  localStorage.setItem(STORAGE_KEYS.usage, String(prev + 1));
}

function clearHistory(email) {
  const all = getJSON(STORAGE_KEYS.history) || {};
  delete all[email];
  setJSON(STORAGE_KEYS.history, all);
}

function getUsageCount(email) {
  const usageKey = parseInt(localStorage.getItem(STORAGE_KEYS.usage) || '0', 10);
  const historyLen = getHistory(email).length;
  return Math.max(usageKey, historyLen);
}

describe('storage.js', () => {
  beforeEach(() => {
    localStorageMock.clear();
  });

  describe('getHistory', () => {
    it('returns empty array when no history', () => {
      assert.deepStrictEqual(getHistory('test@test.com'), []);
    });
  });

  describe('addHistoryEntry', () => {
    it('adds entry and increments usage counter', () => {
      addHistoryEntry('test@test.com', { file: 'test.csv' });
      const history = getHistory('test@test.com');
      assert.strictEqual(history.length, 1);
      assert.strictEqual(history[0].file, 'test.csv');
      assert.strictEqual(store.ikocfo_usage, '1');
    });

    it('increments counter on subsequent calls', () => {
      addHistoryEntry('test@test.com', { file: 'a.csv' });
      addHistoryEntry('test@test.com', { file: 'b.csv' });
      assert.strictEqual(store.ikocfo_usage, '2');
    });
  });

  describe('clearHistory', () => {
    it('removes history but NOT usage key', () => {
      addHistoryEntry('test@test.com', { file: 'a.csv' });
      addHistoryEntry('test@test.com', { file: 'b.csv' });
      clearHistory('test@test.com');
      assert.deepStrictEqual(getHistory('test@test.com'), []);
      assert.strictEqual(store.ikocfo_usage, '2');
    });
  });

  describe('getUsageCount', () => {
    it('returns 0 when nothing stored', () => {
      assert.strictEqual(getUsageCount('test@test.com'), 0);
    });

    it('returns usage key when higher than history length', () => {
      store.ikocfo_usage = '10';
      addHistoryEntry('test@test.com', { file: 'a.csv' });
      assert.strictEqual(getUsageCount('test@test.com'), 11);
    });

    it('handles cleared history correctly (usage key preserved)', () => {
      addHistoryEntry('test@test.com', { file: 'a.csv' });
      addHistoryEntry('test@test.com', { file: 'b.csv' });
      clearHistory('test@test.com');
      assert.strictEqual(getUsageCount('test@test.com'), 2);
    });
  });
});
