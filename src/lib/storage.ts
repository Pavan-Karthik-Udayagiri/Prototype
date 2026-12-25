import { SAMPLE_DINNER_RECORD } from '../data/samples';
import type { SavedExpenseRecord } from '../types/expense';

const STORAGE_KEY = 'shared_expense_assistant_records_v1';

export function loadSavedExpenses(): SavedExpenseRecord[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return [SAMPLE_DINNER_RECORD];
    }
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) {
      return [SAMPLE_DINNER_RECORD];
    }
    return parsed as SavedExpenseRecord[];
  } catch {
    return [SAMPLE_DINNER_RECORD];
  }
}

export function saveExpenses(records: SavedExpenseRecord[]): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(records));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function upsertExpenseRecord(
  existing: SavedExpenseRecord[],
  record: SavedExpenseRecord
): SavedExpenseRecord[] {
  const index = existing.findIndex((item) => item.id === record.id);
  let next: SavedExpenseRecord[];
  if (index >= 0) {
    next = [...existing];
    next[index] = record;
  } else {
    next = [record, ...existing];
  }
  saveExpenses(next);
  return next;
}

export function deleteExpenseRecord(
  existing: SavedExpenseRecord[],
  id: string
): SavedExpenseRecord[] {
  const next = existing.filter((item) => item.id !== id);
  saveExpenses(next);
  return next;
}

export function resetToSampleExpenses(): SavedExpenseRecord[] {
  const next = [SAMPLE_DINNER_RECORD];
  saveExpenses(next);
  return next;
}
