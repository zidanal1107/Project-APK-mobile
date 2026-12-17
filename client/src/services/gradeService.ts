import AsyncStorage from "@react-native-async-storage/async-storage";
import type { GradeItem } from "../types/grade";

const gradesKey = (userId: number) => `@campus_grades:${userId}`;

export async function loadGrades(userId: number): Promise<GradeItem[]> {
  try {
    const raw = await AsyncStorage.getItem(gradesKey(userId));

    if (!raw) return [];

    const parsed: unknown = JSON.parse(raw);

    return Array.isArray(parsed) ? (parsed as GradeItem[]) : [];
  } catch (error) {
    console.warn("Gagal memuat data nilai:", error);
    return [];
  }
}

export async function saveGrades(
  userId: number,
  items: GradeItem[],
): Promise<void> {
  try {
    await AsyncStorage.setItem(gradesKey(userId), JSON.stringify(items));
  } catch (error) {
    console.warn("Gagal menyimpan data nilai:", error);
  }
}
