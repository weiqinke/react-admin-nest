import { getUserState } from "@/api/session";
import { useCallback, useEffect, useMemo, useState } from "react";

export type ConfigurableColumn = {
  key?: string | number;
  dataIndex?: string | string[] | number;
  title?: any;
  [extra: string]: any;
};

export type ColumnSettingItem = {
  key: string;
  label: string;
  visible: boolean;
  locked: boolean;
};

type StoredPreference = {
  order: string[];
  hidden: string[];
};

const STORAGE_PREFIX = "table_columns_v1";
const DEFAULT_LOCKED_KEYS = ["actions"];

export function resolveColumnKey(column: ConfigurableColumn, index: number): string {
  if (column.key != null && String(column.key).trim() !== "") return String(column.key);
  if (Array.isArray(column.dataIndex)) return column.dataIndex.map(String).join(".");
  if (column.dataIndex != null && String(column.dataIndex).trim() !== "") return String(column.dataIndex);
  if (typeof column.title === "string" && column.title.trim() !== "") return column.title.trim();
  return `col_${index}`;
}

function resolveColumnLabel(column: ConfigurableColumn, fallbackKey: string): string {
  if (typeof column.title === "string" && column.title.trim() !== "") return column.title.trim();
  return fallbackKey;
}

function storageKey(tableId: string): string {
  const uid = getUserState().uid || "anonymous";
  return `${STORAGE_PREFIX}:${uid}:${tableId}`;
}

function sanitizePreference(raw: unknown, configurableKeys: string[]): StoredPreference {
  const validSet = new Set(configurableKeys);
  const seen = new Set<string>();
  const order: string[] = [];

  if (raw && typeof raw === "object" && Array.isArray((raw as any).order)) {
    for (const item of (raw as any).order) {
      const key = String(item);
      if (validSet.has(key) && !seen.has(key)) {
        seen.add(key);
        order.push(key);
      }
    }
  }
  for (const key of configurableKeys) {
    if (!seen.has(key)) {
      seen.add(key);
      order.push(key);
    }
  }

  const hiddenSet = new Set<string>();
  if (raw && typeof raw === "object" && Array.isArray((raw as any).hidden)) {
    for (const item of (raw as any).hidden) {
      const key = String(item);
      if (validSet.has(key)) hiddenSet.add(key);
    }
  }
  if (configurableKeys.length > 0 && hiddenSet.size >= configurableKeys.length) {
    hiddenSet.delete(order[0]);
  }

  return { order, hidden: Array.from(hiddenSet) };
}

function readPreference(tableId: string, configurableKeys: string[]): StoredPreference {
  try {
    const text = window.localStorage.getItem(storageKey(tableId));
    if (!text) return sanitizePreference(null, configurableKeys);
    return sanitizePreference(JSON.parse(text), configurableKeys);
  } catch {
    return sanitizePreference(null, configurableKeys);
  }
}

function writePreference(tableId: string, preference: StoredPreference) {
  try {
    window.localStorage.setItem(storageKey(tableId), JSON.stringify(preference));
  } catch {
    /* localStorage 不可用或配额不足时保留内存状态 */
  }
}

export default function useColumnSettings<T extends ConfigurableColumn>(tableId: string, allColumns: T[], options: { lockedKeys?: string[] } = {}) {
  const lockedKeysSignature = (options.lockedKeys || DEFAULT_LOCKED_KEYS).join(",");
  const lockedSet = useMemo(() => new Set(lockedKeysSignature ? lockedKeysSignature.split(",") : []), [lockedKeysSignature]);

  const keyedColumns = useMemo(
    () =>
      allColumns.map((column, index) => {
        const key = resolveColumnKey(column, index);
        return {
          key,
          label: resolveColumnLabel(column, key),
          locked: lockedSet.has(key),
          column
        };
      }),
    [allColumns, lockedSet]
  );

  const keysSignature = keyedColumns
    .filter(item => !item.locked)
    .map(item => item.key)
    .join("\u0000");
  const configurableKeys = useMemo(() => (keysSignature ? keysSignature.split("\u0000") : []), [keysSignature]);

  const [preference, setPreference] = useState<StoredPreference>(() => readPreference(tableId, configurableKeys));

  useEffect(() => {
    setPreference(readPreference(tableId, configurableKeys));
  }, [tableId, configurableKeys]);

  const updatePreference = useCallback(
    (updater: (current: StoredPreference) => StoredPreference) => {
      setPreference(current => {
        const normalizedCurrent = sanitizePreference(current, configurableKeys);
        const next = sanitizePreference(updater(normalizedCurrent), configurableKeys);
        writePreference(tableId, next);
        return next;
      });
    },
    [tableId, configurableKeys]
  );

  const toggleColumn = useCallback(
    (key: string, visible: boolean) => {
      updatePreference(current => {
        const hidden = new Set(current.hidden);
        if (visible) {
          hidden.delete(key);
        } else if (configurableKeys.length - hidden.size > 1) {
          hidden.add(key);
        }
        return { ...current, hidden: Array.from(hidden) };
      });
    },
    [updatePreference, configurableKeys.length]
  );

  const moveColumn = useCallback(
    (key: string, direction: "up" | "down") => {
      updatePreference(current => {
        const order = [...current.order];
        const index = order.indexOf(key);
        if (index < 0) return current;
        const target = direction === "up" ? index - 1 : index + 1;
        if (target < 0 || target >= order.length) return current;
        [order[index], order[target]] = [order[target], order[index]];
        return { ...current, order };
      });
    },
    [updatePreference]
  );

  const resetColumns = useCallback(() => {
    const next = sanitizePreference(null, configurableKeys);
    setPreference(next);
    try {
      window.localStorage.removeItem(storageKey(tableId));
    } catch {
      /* ignore */
    }
  }, [tableId, configurableKeys]);

  const normalized = useMemo(() => sanitizePreference(preference, configurableKeys), [preference, configurableKeys]);
  const hiddenSet = useMemo(() => new Set(normalized.hidden), [normalized.hidden]);
  const byKey = useMemo(() => new Map(keyedColumns.map(item => [item.key, item])), [keyedColumns]);

  const items: ColumnSettingItem[] = useMemo(
    () =>
      normalized.order
        .map(key => byKey.get(key))
        .filter((item): item is NonNullable<typeof item> => Boolean(item))
        .map(item => ({
          key: item.key,
          label: item.label,
          visible: !hiddenSet.has(item.key),
          locked: false
        })),
    [normalized.order, byKey, hiddenSet]
  );

  const columns = useMemo(() => {
    const orderedConfigurable = normalized.order
      .filter(key => !hiddenSet.has(key))
      .map(key => byKey.get(key)?.column)
      .filter((col): col is T => Boolean(col));
    const lockedColumns = keyedColumns.filter(item => item.locked).map(item => item.column);
    return [...orderedConfigurable, ...lockedColumns];
  }, [normalized.order, hiddenSet, byKey, keyedColumns]);

  const visibleCount = items.filter(item => item.visible).length;
  const isCustomized = normalized.hidden.length > 0 || normalized.order.some((key, index) => configurableKeys[index] !== key);

  return {
    columns,
    items,
    visibleCount,
    isCustomized,
    toggleColumn,
    moveColumn,
    resetColumns
  };
}
