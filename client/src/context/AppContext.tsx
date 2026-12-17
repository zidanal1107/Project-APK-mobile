import React, {
  createContext,
  useCallback,
  useContext,
  useState,
  useEffect,
} from "react";

import AsyncStorage from "@react-native-async-storage/async-storage";

import type { ScheduleItem } from "../types/schedule";
import type { FinanceItem } from "../types/finance";
import { isISODate, toISODate } from "../utils/finance";

import {
  getSettings,
  type AppSettings,
} from "../services/settingsService";

import {
  syncScheduleNotification,
  syncAllScheduleNotifications,
  cancelScheduleNotifications,
} from "../services/notificationService";

import {
  listSchedules,
  createSchedule as apiCreateSchedule,
  updateSchedule as apiUpdateSchedule,
  deleteSchedule as apiDeleteSchedule,
  type SchedulePayload,
} from "../services/scheduleService";

import {
  listFinances,
  createFinance as apiCreateFinance,
  updateFinance as apiUpdateFinance,
  deleteFinance as apiDeleteFinance,
  type FinancePayload,
} from "../services/financeService";

import { useAuth } from "./AuthContext";

export type { ScheduleItem, FinanceItem };

interface AppContextType {
  schedules: ScheduleItem[];
  finances: FinanceItem[];
  isLoading: boolean;
  error: string | null;
  refresh: () => Promise<void>;

  addSchedule: (
    item: Omit<ScheduleItem, "id" | "jamDibuat">
  ) => Promise<void>;
  updateSchedule: (
    id: string,
    item: Omit<ScheduleItem, "id" | "jamDibuat">
  ) => Promise<void>;
  deleteSchedule: (id: string) => Promise<void>;

  addFinance: (item: Omit<FinanceItem, "id">) => Promise<void>;
  updateFinance: (
    id: string,
    item: Omit<FinanceItem, "id">
  ) => Promise<void>;
  deleteFinance: (id: string) => Promise<void>;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

const LEGACY_SCHEDULE_KEY = "@campus_schedules";
const LEGACY_FINANCE_KEY = "@campus_finances";

const schedulesKey = (userId: number) => `@campus_schedules:${userId}`;
const financesKey = (userId: number) => `@campus_finances:${userId}`;

let localCounter = 0;

const isLocalId = (id: string) => id.startsWith("local_");

const localId = (prefix: string) =>
  `local_${prefix}_${Date.now()}_${localCounter++}`;

const nowTime = () =>
  new Date().toLocaleTimeString("id-ID", {
    hour: "2-digit",
    minute: "2-digit",
  });

function parseCache<T>(raw: string | null): T[] {
  if (!raw) return [];

  try {
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : [];
  } catch {
    return [];
  }
}

async function readCache<T>(key: string): Promise<T[]> {
  try {
    return parseCache<T>(await AsyncStorage.getItem(key));
  } catch {
    return [];
  }
}

async function writeCache<T>(key: string, items: T[]): Promise<void> {
  try {
    await AsyncStorage.setItem(key, JSON.stringify(items));
  } catch (error) {
    console.warn("Gagal menulis cache lokal:", error);
  }
}

const toSchedulePayload = (item: ScheduleItem): SchedulePayload => ({
  name: item.name,
  hari: item.hari,
  start: item.start,
  end: item.end,
  class: item.class,
  dosen: item.dosen,
  ruangan: item.ruangan,
  type: item.type,
});

const toFinancePayload = (item: FinanceItem): FinancePayload => ({
  title: item.title,
  amount: item.amount,
  type: item.type,
  kategori: item.kategori,
  date: isISODate(item.date) ? item.date : toISODate(),
});

async function syncNotifications(
  schedules: ScheduleItem[],
  settings: AppSettings,
): Promise<void> {
  // Item lokal belum punya ID server, jadi belum dipasangi pengingat.
  const active = schedules.filter(
    (item) => !isLocalId(item.id) && !item.pendingDelete,
  );

  try {
    await syncAllScheduleNotifications(active, settings.notifications);
  } catch (error) {
    console.error("Gagal menyinkronkan notifikasi jadwal:", error);
  }
}

async function loadFromCache(userId: number): Promise<{
  schedules: ScheduleItem[];
  finances: FinanceItem[];
}> {
  const sKey = schedulesKey(userId);
  const fKey = financesKey(userId);

  const [storedS, storedF, legacyS, legacyF] = await Promise.all([
    AsyncStorage.getItem(sKey),
    AsyncStorage.getItem(fKey),
    AsyncStorage.getItem(LEGACY_SCHEDULE_KEY),
    AsyncStorage.getItem(LEGACY_FINANCE_KEY),
  ]);

  let schedules = parseCache<ScheduleItem>(storedS);
  let finances = parseCache<FinanceItem>(storedF);

  // Data lama (key global) dipindah ke cache per-user dan ditandai
  // perlu disinkronkan, sehingga tidak hilang saat beralih ke DB.
  if (storedS === null && legacyS) {
    schedules = parseCache<ScheduleItem>(legacyS).map((item) => ({
      ...item,
      id: isLocalId(item.id) ? item.id : `local_s_${item.id}`,
      pendingSync: true,
    }));

    await Promise.all([
      writeCache(sKey, schedules),
      AsyncStorage.removeItem(LEGACY_SCHEDULE_KEY),
    ]);
  }

  if (storedF === null && legacyF) {
    finances = parseCache<FinanceItem>(legacyF).map((item) => ({
      ...item,
      id: isLocalId(item.id) ? item.id : `local_f_${item.id}`,
      pendingSync: true,
    }));

    await Promise.all([
      writeCache(fKey, finances),
      AsyncStorage.removeItem(LEGACY_FINANCE_KEY),
    ]);
  }

  return { schedules, finances };
}

export const AppProvider = ({
  children,
}: {
  children: React.ReactNode;
}) => {
  const { user } = useAuth();
  const userId = user?.id ?? null;

  const [schedules, setSchedules] = useState<ScheduleItem[]>([]);
  const [finances, setFinances] = useState<FinanceItem[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const patchScheduleCache = async (
    id: number,
    updater: (items: ScheduleItem[]) => ScheduleItem[],
  ) => {
    const key = schedulesKey(id);
    await writeCache(key, updater(await readCache<ScheduleItem>(key)));
  };

  const patchFinanceCache = async (
    id: number,
    updater: (items: FinanceItem[]) => FinanceItem[],
  ) => {
    const key = financesKey(id);
    await writeCache(key, updater(await readCache<FinanceItem>(key)));
  };

  const syncFromServer = async (id: number): Promise<void> => {
    const [remoteS, remoteF] = await Promise.all([
      listSchedules(),
      listFinances(),
    ]);

    const cachedS = await readCache<ScheduleItem>(schedulesKey(id));
    const cachedF = await readCache<FinanceItem>(financesKey(id));

    const createdS: ScheduleItem[] = [];
    const failedCreateS: ScheduleItem[] = [];
    for (const item of cachedS.filter(
      (i) => i.pendingSync && isLocalId(i.id) && !i.pendingDelete,
    )) {
      try {
        createdS.push(await apiCreateSchedule(toSchedulePayload(item)));
      } catch (error) {
        console.warn("Gagal mengirim jadwal baru:", error);
        failedCreateS.push(item);
      }
    }

    const createdF: FinanceItem[] = [];
    const failedCreateF: FinanceItem[] = [];
    for (const item of cachedF.filter(
      (i) => i.pendingSync && isLocalId(i.id) && !i.pendingDelete,
    )) {
      try {
        createdF.push(await apiCreateFinance(toFinancePayload(item)));
      } catch (error) {
        console.warn("Gagal mengirim transaksi baru:", error);
        failedCreateF.push(item);
      }
    }

    const updatedS = new Map<string, ScheduleItem>();
    const failedUpdateS = new Map<string, ScheduleItem>();
    for (const item of cachedS.filter(
      (i) => i.pendingSync && !isLocalId(i.id) && !i.pendingDelete,
    )) {
      try {
        updatedS.set(
          item.id,
          await apiUpdateSchedule(item.id, toSchedulePayload(item)),
        );
      } catch (error) {
        console.warn("Gagal mengirim perubahan jadwal:", error);
        failedUpdateS.set(item.id, item);
      }
    }

    const updatedF = new Map<string, FinanceItem>();
    const failedUpdateF = new Map<string, FinanceItem>();
    for (const item of cachedF.filter(
      (i) => i.pendingSync && !isLocalId(i.id) && !i.pendingDelete,
    )) {
      try {
        updatedF.set(
          item.id,
          await apiUpdateFinance(item.id, toFinancePayload(item)),
        );
      } catch (error) {
        console.warn("Gagal mengirim perubahan transaksi:", error);
        failedUpdateF.set(item.id, item);
      }
    }

    const deletedS = new Set<string>();
    const failedDeleteS = new Map<string, ScheduleItem>();
    for (const item of cachedS.filter(
      (i) => i.pendingDelete && !isLocalId(i.id),
    )) {
      try {
        await apiDeleteSchedule(item.id);
        deletedS.add(item.id);
      } catch (error) {
        console.warn("Gagal menghapus jadwal di server:", error);
        failedDeleteS.set(item.id, item);
      }
    }

    const deletedF = new Set<string>();
    const failedDeleteF = new Map<string, FinanceItem>();
    for (const item of cachedF.filter(
      (i) => i.pendingDelete && !isLocalId(i.id),
    )) {
      try {
        await apiDeleteFinance(item.id);
        deletedF.add(item.id);
      } catch (error) {
        console.warn("Gagal menghapus transaksi di server:", error);
        failedDeleteF.set(item.id, item);
      }
    }

    const finalSchedules = [
      ...createdS,
      ...failedCreateS,
      ...remoteS.map((remote) => {
        const failedDelete = failedDeleteS.get(remote.id);
        if (failedDelete) return failedDelete;

        const successfulUpdate = updatedS.get(remote.id);
        if (successfulUpdate) return successfulUpdate;

        return failedUpdateS.get(remote.id) ?? remote;
      }),
    ].filter((item) => !deletedS.has(item.id));

    const finalFinances = [
      ...createdF,
      ...failedCreateF,
      ...remoteF.map((remote) => {
        const failedDelete = failedDeleteF.get(remote.id);
        if (failedDelete) return failedDelete;

        const successfulUpdate = updatedF.get(remote.id);
        if (successfulUpdate) return successfulUpdate;

        return failedUpdateF.get(remote.id) ?? remote;
      }),
    ].filter((item) => !deletedF.has(item.id));

    setSchedules(finalSchedules);
    setFinances(finalFinances);

    await Promise.all([
      writeCache(schedulesKey(id), finalSchedules),
      writeCache(financesKey(id), finalFinances),
    ]);

    await syncNotifications(finalSchedules, await getSettings());
    setError(null);
  };

  useEffect(() => {
    let cancelled = false;

    async function initialize() {
      if (userId === null) {
        setSchedules([]);
        setFinances([]);
        setError(null);
        return;
      }

      setIsLoading(true);

      try {
        const cached = await loadFromCache(userId);

        if (cancelled) return;

        setSchedules(cached.schedules.filter((i) => !i.pendingDelete));
        setFinances(cached.finances.filter((i) => !i.pendingDelete));

        await syncNotifications(cached.schedules, await getSettings());

        await syncFromServer(userId);
      } catch (syncError) {
        console.warn("Gagal memuat data dari server:", syncError);

        if (!cancelled) {
          setError(
            "Tidak dapat terhubung ke server. Data tetap tersimpan di perangkat.",
          );
        }
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    initialize();

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const refresh = useCallback(async (): Promise<void> => {
    if (userId === null) return;

    setIsLoading(true);

    try {
      await syncFromServer(userId);
    } catch (syncError) {
      console.warn("Gagal menyinkronkan data:", syncError);
      setError(
        "Sinkronisasi gagal. Perubahan tetap tersimpan di perangkat.",
      );
    } finally {
      setIsLoading(false);
    }
  }, [userId]);

  // =====================================
  // CRUD JADWAL
  // =====================================

  const addSchedule = async (
    item: Omit<ScheduleItem, "id" | "jamDibuat">
  ) => {
    const id = localId("s");
    const newItem: ScheduleItem = {
      ...item,
      id,
      jamDibuat: nowTime(),
      pendingSync: true,
    };

    setSchedules((prev) => [newItem, ...prev]);

    if (userId === null) return;

    await patchScheduleCache(userId, (prev) => [newItem, ...prev]);

    try {
      const created = await apiCreateSchedule(toSchedulePayload(newItem));

      setSchedules((prev) =>
        prev.map((schedule) => (schedule.id === id ? created : schedule)),
      );
      await patchScheduleCache(userId, (prev) =>
        prev.map((schedule) => (schedule.id === id ? created : schedule)),
      );
    } catch (syncError) {
      console.warn("Jadwal baru menunggu sinkron:", syncError);
      setError("Jadwal tersimpan di perangkat dan akan disinkronkan.");
    }
  };

  const updateSchedule = async (
    id: string,
    item: Omit<ScheduleItem, "id" | "jamDibuat">
  ) => {
    const existing = schedules.find((schedule) => schedule.id === id);

    const updated: ScheduleItem = {
      ...item,
      id,
      jamDibuat: existing?.jamDibuat || nowTime(),
      pendingSync: true,
    };

    setSchedules((prev) =>
      prev.map((schedule) => (schedule.id === id ? updated : schedule)),
    );

    if (userId === null) return;

    await patchScheduleCache(userId, (prev) =>
      prev.map((schedule) => (schedule.id === id ? updated : schedule)),
    );

    // Item lokal akan dikirim (POST) saat sinkronisasi berikutnya.
    if (isLocalId(id)) return;

    try {
      const result = await apiUpdateSchedule(id, toSchedulePayload(updated));

      setSchedules((prev) =>
        prev.map((schedule) => (schedule.id === id ? result : schedule)),
      );
      await patchScheduleCache(userId, (prev) =>
        prev.map((schedule) => (schedule.id === id ? result : schedule)),
      );
    } catch (syncError) {
      console.warn("Perubahan jadwal menunggu sinkron:", syncError);
      setError("Perubahan jadwal akan disinkronkan saat online.");
    }
  };

  const deleteSchedule = async (id: string) => {
    setSchedules((prev) => prev.filter((schedule) => schedule.id !== id));

    if (userId !== null) {
      await patchScheduleCache(userId, (prev) =>
        isLocalId(id)
          ? prev.filter((schedule) => schedule.id !== id)
          : prev.map((schedule) =>
              schedule.id === id
                ? {
                    ...schedule,
                    pendingDelete: true,
                    pendingSync: false,
                  }
                : schedule,
            ),
      );

      if (!isLocalId(id)) {
        try {
          await apiDeleteSchedule(id);
          await patchScheduleCache(userId, (prev) =>
            prev.filter((schedule) => schedule.id !== id),
          );
        } catch (syncError) {
          console.warn("Hapus jadwal menunggu sinkron:", syncError);
          setError("Penghapusan jadwal akan disinkronkan saat online.");
        }
      }
    }

    try {
      await cancelScheduleNotifications(id);
    } catch (notificationError) {
      console.error("Gagal membatalkan notifikasi jadwal:", notificationError);
    }
  };

  // =====================================
  // CRUD KEUANGAN
  // =====================================

  const addFinance = async (item: Omit<FinanceItem, "id">) => {
    const id = localId("f");
    const newItem: FinanceItem = {
      ...item,
      id,
      pendingSync: true,
    };

    setFinances((prev) => [newItem, ...prev]);

    if (userId === null) return;

    await patchFinanceCache(userId, (prev) => [newItem, ...prev]);

    try {
      const created = await apiCreateFinance(toFinancePayload(newItem));

      setFinances((prev) =>
        prev.map((finance) => (finance.id === id ? created : finance)),
      );
      await patchFinanceCache(userId, (prev) =>
        prev.map((finance) => (finance.id === id ? created : finance)),
      );
    } catch (syncError) {
      console.warn("Transaksi baru menunggu sinkron:", syncError);
      setError("Transaksi tersimpan di perangkat dan akan disinkronkan.");
    }
  };

  const updateFinance = async (
    id: string,
    item: Omit<FinanceItem, "id">
  ) => {
    const updated: FinanceItem = {
      ...item,
      id,
      pendingSync: true,
    };

    setFinances((prev) =>
      prev.map((finance) => (finance.id === id ? updated : finance)),
    );

    if (userId === null) return;

    await patchFinanceCache(userId, (prev) =>
      prev.map((finance) => (finance.id === id ? updated : finance)),
    );

    if (isLocalId(id)) return;

    try {
      const result = await apiUpdateFinance(id, toFinancePayload(updated));

      setFinances((prev) =>
        prev.map((finance) => (finance.id === id ? result : finance)),
      );
      await patchFinanceCache(userId, (prev) =>
        prev.map((finance) => (finance.id === id ? result : finance)),
      );
    } catch (syncError) {
      console.warn("Perubahan transaksi menunggu sinkron:", syncError);
      setError("Perubahan transaksi akan disinkronkan saat online.");
    }
  };

  const deleteFinance = async (id: string) => {
    setFinances((prev) => prev.filter((finance) => finance.id !== id));

    if (userId !== null) {
      await patchFinanceCache(userId, (prev) =>
        isLocalId(id)
          ? prev.filter((finance) => finance.id !== id)
          : prev.map((finance) =>
              finance.id === id
                ? {
                    ...finance,
                    pendingDelete: true,
                    pendingSync: false,
                  }
                : finance,
            ),
      );

      if (!isLocalId(id)) {
        try {
          await apiDeleteFinance(id);
          await patchFinanceCache(userId, (prev) =>
            prev.filter((finance) => finance.id !== id),
          );
        } catch (syncError) {
          console.warn("Hapus transaksi menunggu sinkron:", syncError);
          setError("Penghapusan transaksi akan disinkronkan saat online.");
        }
      }
    }
  };

  return (
    <AppContext.Provider
      value={{
        schedules,
        finances,
        isLoading,
        error,
        refresh,

        addSchedule,
        updateSchedule,
        deleteSchedule,

        addFinance,
        updateFinance,
        deleteFinance,
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);

  if (!context) {
    throw new Error(
      "useApp harus digunakan di dalam AppProvider"
    );
  }

  return context;
};
