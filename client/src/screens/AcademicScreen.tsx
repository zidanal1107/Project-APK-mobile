import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  Modal,
  Alert,
  KeyboardAvoidingView,
  Platform,
  ActivityIndicator,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import { Ionicons } from "@expo/vector-icons";

import { useAuth } from "../context/AuthContext";
import {
  GRADE_LETTERS,
  type GradeItem,
  type GradeLetter,
} from "../types/grade";
import {
  formatNilai,
  hitungIPK,
  hitungIPS,
  simulasiTarget,
  sksSemester,
  totalSks,
} from "../utils/grade";
import { loadGrades, saveGrades } from "../services/gradeService";
import {
  SEMESTERS,
  getSettings,
} from "../services/settingsService";

export default function AcademicScreen({ navigation }: any) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  const isPaid = Boolean(user?.isPaid);

  const [items, setItems] = useState<GradeItem[]>([]);
  const [selectedSemester, setSelectedSemester] = useState("Semester 1");
  const [isLoading, setIsLoading] = useState(true);

  const [modalVisible, setModalVisible] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [kode, setKode] = useState("");
  const [nama, setNama] = useState("");
  const [sks, setSks] = useState("");
  const [grade, setGrade] = useState<GradeLetter>("A");

  const [target, setTarget] = useState("3.50");
  const [rencanaSks, setRencanaSks] = useState("18");

  useEffect(() => {
    let cancelled = false;

    async function initialize() {
      setIsLoading(true);

      try {
        const [saved, settings] = await Promise.all([
          userId === null ? Promise.resolve([]) : loadGrades(userId),
          getSettings(),
        ]);

        if (cancelled) return;

        setItems(saved);
        setSelectedSemester(settings.activeSemester || "Semester 1");
      } catch (error) {
        console.warn("Gagal memuat data nilai:", error);
      } finally {
        if (!cancelled) setIsLoading(false);
      }
    }

    initialize();

    return () => {
      cancelled = true;
    };
  }, [userId]);

  const persist = async (next: GradeItem[]) => {
    setItems(next);

    if (userId !== null) {
      await saveGrades(userId, next);
    }
  };

  const openAdd = () => {
    setEditingId(null);
    setKode("");
    setNama("");
    setSks("");
    setGrade("A");
    setModalVisible(true);
  };

  const openEdit = (item: GradeItem) => {
    setEditingId(item.id);
    setKode(item.kode);
    setNama(item.nama);
    setSks(String(item.sks));
    setGrade(item.grade);
    setModalVisible(true);
  };

  const handleSave = async () => {
    const sksValue = Number(sks);

    if (!kode.trim() || !nama.trim()) {
      Alert.alert("Perhatian", "Kode dan nama mata kuliah wajib diisi.");
      return;
    }

    if (
      !Number.isInteger(sksValue) ||
      sksValue < 1 ||
      sksValue > 24
    ) {
      Alert.alert("Perhatian", "SKS harus berupa bilangan 1 sampai 24.");
      return;
    }

    const payload: GradeItem = {
      id: editingId ?? `grade_${Date.now()}`,
      semester: selectedSemester,
      kode: kode.trim(),
      nama: nama.trim(),
      sks: sksValue,
      grade,
    };

    await persist(
      editingId
        ? items.map((item) => (item.id === editingId ? payload : item))
        : [...items, payload],
    );

    setModalVisible(false);
  };

  const handleDelete = (id: string) => {
    Alert.alert("Hapus Mata Kuliah", "Yakin ingin menghapus ini?", [
      { text: "Batal", style: "cancel" },
      {
        text: "Hapus",
        style: "destructive",
        onPress: () => void persist(items.filter((item) => item.id !== id)),
      },
    ]);
  };

  const ipk = hitungIPK(items);
  const ips = hitungIPS(items, selectedSemester);
  const semesterItems = items.filter(
    (item) => item.semester === selectedSemester,
  );
  const simulasi = simulasiTarget(
    items,
    Number(target),
    Number(rencanaSks),
  );

  if (!isPaid) {
    return (
      <SafeAreaView className="flex-1 bg-blue-50/40">
        <ScrollView className="flex-1 px-5 pt-5">
          <Text className="text-2xl font-bold text-slate-900">
            Kalkulator IPK
          </Text>
          <Text className="mt-1 text-xs text-blue-600 font-semibold">
            Perencana Studi / Semester
          </Text>

          <View className="mt-6 rounded-2xl border border-amber-200 bg-amber-50 p-5 items-center">
            <Text className="text-3xl">🔒</Text>
            <Text className="mt-3 text-base font-bold text-amber-900">
              Fitur Paket Pro
            </Text>
            <Text className="mt-2 text-xs leading-4 text-amber-800 text-center">
              Kalkulator IPK dan perencana studi tersedia setelah paket AI
              aktif. Aktifkan lewat halaman Asisten.
            </Text>
            <TouchableOpacity
              onPress={() => navigation?.navigate("Chatbot")}
              className="mt-4 rounded-xl bg-amber-600 px-5 py-3"
            >
              <Text className="text-white font-bold text-sm">
                Buka halaman Bayar
              </Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView className="flex-1 bg-blue-50/40">
      <ScrollView className="flex-1 px-5 pt-5">
        <Text className="text-2xl font-bold text-slate-900">
          Kalkulator IPK
        </Text>
        <Text className="mt-1 text-xs text-blue-600 font-semibold">
          Hitung IPK, IPS, dan rencanakan studi semester depan
        </Text>

        {isLoading ? (
          <View className="mt-6 flex-row items-center gap-2">
            <ActivityIndicator size="small" color="#2563EB" />
            <Text className="text-xs text-slate-500">Memuat data nilai...</Text>
          </View>
        ) : null}

        {/* Ringkasan */}
        <View className="mt-5 rounded-2xl bg-blue-600 p-5">
          <Text className="text-[11px] font-bold text-blue-100 tracking-wider">
            IPK SEMUA SEMESTER
          </Text>
          <Text className="mt-1 text-3xl font-extrabold text-white">
            {formatNilai(ipk)}
          </Text>
          <View className="mt-3 flex-row justify-between border-t border-white/20 pt-3">
            <View>
              <Text className="text-[10px] text-blue-100">Total SKS</Text>
              <Text className="text-sm font-bold text-white">
                {totalSks(items)} SKS
              </Text>
            </View>
            <View>
              <Text className="text-[10px] text-blue-100">
                IPS {selectedSemester.replace("Semester ", "")}
              </Text>
              <Text className="text-sm font-bold text-white">
                {formatNilai(ips)}
              </Text>
            </View>
            <View>
              <Text className="text-[10px] text-blue-100">SKS semester</Text>
              <Text className="text-sm font-bold text-white">
                {sksSemester(items, selectedSemester)} SKS
              </Text>
            </View>
          </View>
        </View>

        {/* Pilih semester */}
        <Text className="mt-6 mb-2 text-sm font-bold text-slate-800">
          Semester
        </Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          className="flex-row gap-2"
        >
          {SEMESTERS.map((semester) => (
            <TouchableOpacity
              key={semester}
              onPress={() => setSelectedSemester(semester)}
              className={`px-3 py-2 rounded-xl border ${
                semester === selectedSemester
                  ? "bg-blue-600 border-blue-600"
                  : "bg-white border-blue-200"
              }`}
            >
              <Text
                className={`text-xs font-bold ${
                  semester === selectedSemester
                    ? "text-white"
                    : "text-slate-600"
                }`}
              >
                {semester.replace("Semester ", "SMT ")}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>

        {/* Daftar mata kuliah */}
        <View className="mt-4 flex-row items-center justify-between">
          <Text className="text-sm font-bold text-slate-800">
            Mata Kuliah {selectedSemester}
          </Text>
          <TouchableOpacity
            onPress={openAdd}
            className="rounded-lg bg-blue-600 px-3 py-2"
          >
            <Text className="text-white font-bold text-xs">+ Tambah</Text>
          </TouchableOpacity>
        </View>

        {semesterItems.length === 0 ? (
          <View className="mt-3 rounded-xl border border-dashed border-blue-200 bg-white p-6 items-center">
            <Text className="text-xs text-slate-400">
              Belum ada mata kuliah di semester ini.
            </Text>
          </View>
        ) : (
          semesterItems.map((item) => (
            <View
              key={item.id}
              className="mt-2 rounded-xl border border-blue-100 bg-white p-3 flex-row items-center"
            >
              <View className="flex-1 mr-2">
                <Text className="text-sm font-bold text-slate-900">
                  {item.kode} — {item.nama}
                </Text>
                <Text className="mt-0.5 text-[11px] text-slate-500">
                  {item.sks} SKS · Nilai {item.grade}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => openEdit(item)}
                className="p-2"
              >
                <Ionicons name="pencil-outline" size={18} color="#2563EB" />
              </TouchableOpacity>
              <TouchableOpacity
                onPress={() => handleDelete(item.id)}
                className="p-2"
              >
                <Ionicons name="trash-outline" size={18} color="#EF4444" />
              </TouchableOpacity>
            </View>
          ))
        )}

        {/* Perencana studi */}
        <View className="mt-6 rounded-2xl border border-blue-100 bg-white p-4">
          <Text className="text-sm font-bold text-slate-900">
            Perencana Studi
          </Text>
          <Text className="mt-1 text-[11px] text-slate-500">
            Simulasi nilai yang dibutuhkan untuk mencapai target IPK.
          </Text>

          <View className="mt-3 flex-row gap-3">
            <View className="flex-1">
              <Text className="mb-1 text-xs font-semibold text-slate-600">
                Target IPK
              </Text>
              <TextInput
                value={target}
                onChangeText={setTarget}
                keyboardType="decimal-pad"
                className="rounded-xl border border-blue-200 bg-blue-50/60 px-3 py-2 text-sm"
              />
            </View>
            <View className="flex-1">
              <Text className="mb-1 text-xs font-semibold text-slate-600">
                Rencana SKS
              </Text>
              <TextInput
                value={rencanaSks}
                onChangeText={setRencanaSks}
                keyboardType="numeric"
                className="rounded-xl border border-blue-200 bg-blue-50/60 px-3 py-2 text-sm"
              />
            </View>
          </View>

          {simulasi ? (
            <View className="mt-3 rounded-xl bg-blue-50 p-3">
              <Text className="text-xs text-slate-700">
                Rata-rata nilai yang dibutuhkan:
              </Text>
              <Text className="mt-1 text-lg font-extrabold text-blue-600">
                {formatNilai(simulasi.butuhBobot)} / 4.00
              </Text>
              <Text className="mt-1 text-xs text-slate-600">
                Setara nilai {simulasi.gradeSaran}
                {simulasi.bisaDicapai
                  ? ` · IPK setelahnya ${formatNilai(simulasi.ipkAkhir)}`
                  : " · Target tidak bisa dicapai dengan SKS tersebut"}
              </Text>
            </View>
          ) : null}
        </View>

        <View className="h-8" />
      </ScrollView>

      <Modal
        visible={modalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setModalVisible(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : undefined}
          style={{ flex: 1 }}
        >
          <View className="flex-1 justify-end bg-black/40">
            <View className="bg-white p-6 rounded-t-3xl border-t border-blue-100">
              <Text className="text-lg font-bold text-slate-900 mb-4">
                {editingId ? "Edit" : "Tambah"} Mata Kuliah
              </Text>
              <Text className="text-xs text-slate-500 mb-3">
                {selectedSemester}
              </Text>

              <Text className="mb-1 text-xs font-semibold text-slate-600">
                Kode MK
              </Text>
              <TextInput
                value={kode}
                onChangeText={setKode}
                placeholder="cth: IF301"
                className="rounded-xl border border-blue-200 bg-blue-50/60 px-3 py-2 mb-3 text-sm"
              />

              <Text className="mb-1 text-xs font-semibold text-slate-600">
                Nama Mata Kuliah
              </Text>
              <TextInput
                value={nama}
                onChangeText={setNama}
                placeholder="cth: Pemrograman Mobile"
                className="rounded-xl border border-blue-200 bg-blue-50/60 px-3 py-2 mb-3 text-sm"
              />

              <Text className="mb-1 text-xs font-semibold text-slate-600">
                SKS
              </Text>
              <TextInput
                value={sks}
                onChangeText={setSks}
                keyboardType="numeric"
                placeholder="3"
                className="rounded-xl border border-blue-200 bg-blue-50/60 px-3 py-2 mb-3 text-sm"
              />

              <Text className="mb-2 text-xs font-semibold text-slate-600">
                Nilai
              </Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                className="flex-row gap-2 mb-5"
              >
                {GRADE_LETTERS.map((letter) => (
                  <TouchableOpacity
                    key={letter}
                    onPress={() => setGrade(letter)}
                    className={`px-3 py-2 rounded-xl border ${
                      grade === letter
                        ? "bg-blue-600 border-blue-600"
                        : "bg-white border-blue-200"
                    }`}
                  >
                    <Text
                      className={`text-xs font-bold ${
                        grade === letter ? "text-white" : "text-slate-600"
                      }`}
                    >
                      {letter}
                    </Text>
                  </TouchableOpacity>
                ))}
              </ScrollView>

              <View className="flex-row gap-3 mb-4">
                <TouchableOpacity
                  onPress={() => setModalVisible(false)}
                  className="flex-1 rounded-xl bg-slate-100 py-3 items-center"
                >
                  <Text className="text-sm font-bold text-slate-600">Batal</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  onPress={handleSave}
                  className="flex-1 rounded-xl bg-blue-600 py-3 items-center"
                >
                  <Text className="text-sm font-bold text-white">Simpan</Text>
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </SafeAreaView>
  );
}
