import { NUTRITION_LIMITS } from "@/constants/nutrition";
import { getLocalDateKey } from "@/services/nutrition";
import type { WaterEntry } from "@/types/meal";
import AsyncStorage from "@react-native-async-storage/async-storage";

export const WATER_ENTRIES_KEY = "macrozone_water_entries";

let waterQueue: Promise<void> = Promise.resolve();

function runWaterSerialized<T>(operation: () => Promise<T>): Promise<T> {
  const next = waterQueue.then(operation, operation);
  waterQueue = next.then(
    () => undefined,
    () => undefined,
  );
  return next;
}

function isValidWaterEntry(value: unknown): value is WaterEntry {
  if (typeof value !== "object" || value === null) return false;
  const r = value as Record<string, unknown>;
  return (
    typeof r.id === "string" &&
    r.id.length > 0 &&
    typeof r.amountMl === "number" &&
    Number.isFinite(r.amountMl) &&
    r.amountMl > 0 &&
    typeof r.createdAt === "string" &&
    typeof r.dateKey === "string"
  );
}

async function readWaterUnsafe(): Promise<WaterEntry[]> {
  try {
    const raw = await AsyncStorage.getItem(WATER_ENTRIES_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(isValidWaterEntry);
  } catch {
    return [];
  }
}

export async function getWaterEntries(): Promise<WaterEntry[]> {
  return runWaterSerialized(() => readWaterUnsafe());
}

export async function getWaterEntriesByDate(
  date: Date = new Date(),
): Promise<WaterEntry[]> {
  const targetKey = getLocalDateKey(date);
  const entries = await getWaterEntries();
  return entries
    .filter((entry) => entry.dateKey === targetKey)
    .sort((a, b) => Date.parse(b.createdAt) - Date.parse(a.createdAt));
}

export async function getDailyWaterTotalMl(
  date: Date = new Date(),
): Promise<number> {
  const entries = await getWaterEntriesByDate(date);
  return entries.reduce((sum, entry) => sum + entry.amountMl, 0);
}

export async function addWaterEntry(
  amountMl: number,
  date: Date = new Date(),
): Promise<WaterEntry> {
  const roundedMl = Math.round(amountMl);
  if (
    !Number.isFinite(amountMl) ||
    roundedMl <= 0 ||
    roundedMl > NUTRITION_LIMITS.maxWaterEntryMl
  ) {
    throw new Error("Water amount must be a positive number.");
  }

  return runWaterSerialized(async () => {
    const entries = await readWaterUnsafe();
    const createdAt = date.toISOString();
    const entry: WaterEntry = {
      id: `water-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
      amountMl: roundedMl,
      createdAt,
      dateKey: getLocalDateKey(date),
    };
    await AsyncStorage.setItem(
      WATER_ENTRIES_KEY,
      JSON.stringify([entry, ...entries]),
    );
    return entry;
  });
}

export async function deleteWaterEntry(id: string): Promise<boolean> {
  return runWaterSerialized(async () => {
    const entries = await readWaterUnsafe();
    const filtered = entries.filter((item) => item.id !== id);
    if (filtered.length === entries.length) return false;
    await AsyncStorage.setItem(WATER_ENTRIES_KEY, JSON.stringify(filtered));
    return true;
  });
}

export async function clearAllWaterEntries(): Promise<void> {
  return runWaterSerialized(async () => {
    await AsyncStorage.removeItem(WATER_ENTRIES_KEY);
  });
}
