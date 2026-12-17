import React, { useState } from "react";
import {
  ScrollView,
  Text,
  View,
  TouchableOpacity,
  Alert,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { useApp } from "../context/AppContext";
import { useAuth } from "../context/AuthContext";
import ExportMenu from "../components/ExportMenu";
import {
  exportFinanceCSV,
  exportFinancePDF,
  exportScheduleCSV,
  exportSchedulePDF,
} from "../services/exportService";

export default function HomeScreen({ navigation }: any) {
  const { schedules, finances } = useApp();
  const { user } = useAuth();
  const [exportVisible, setExportVisible] = useState(false);

  const openExport = () => {
    if (!user?.isPaid) {
      Alert.alert(
        "Fitur Paket Pro",
        "Aktifkan paket AI lewat halaman Asisten untuk mengekspor data.",
      );
      return;
    }

    setExportVisible(true);
  };

  const handleExport = async (kind: "schedule" | "finance", format: "pdf" | "csv") => {
    setExportVisible(false);

    try {
      if (kind === "schedule") {
        if (format === "pdf") await exportSchedulePDF(schedules);
        else await exportScheduleCSV(schedules);
      } else {
        if (format === "pdf") await exportFinancePDF(finances);
        else await exportFinanceCSV(finances);
      }
    } catch (error) {
      console.error("Gagal mengekspor data:", error);
      Alert.alert(
        "Gagal",
        `Data tidak berhasil diekspor: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  };

  const displayName = user?.name || "Mahasiswa";
  const userInitial = displayName.trim().charAt(0).toUpperCase();

  const currentDate = new Date().toLocaleDateString("id-ID", {
    weekday: "long",
    day: "numeric",
    month: "long",
    year: "numeric",
  });

  const totalPemasukan = finances
    .filter((f) => f.type === "pemasukan")
    .reduce((a, b) => a + b.amount, 0);

  const totalPengeluaran = finances
    .filter((f) => f.type === "pengeluaran")
    .reduce((a, b) => a + b.amount, 0);

  const totalSaldo = totalPemasukan - totalPengeluaran;
  const nextSchedule = schedules[0];

  return (
    <SafeAreaView className="flex-1 bg-blue-50/40">
      <ScrollView
        className="flex-1 px-5 pt-4"
        showsVerticalScrollIndicator={false}
      >
        {/* Header Profil */}
        <View className="flex-row justify-between items-center mt-2 mb-6">
          <View className="flex-1 mr-3">
            <Text className="text-2xl font-bold text-slate-900">
              Halo, {displayName} 👋
            </Text>

            <Text className="text-xs font-medium text-blue-600 mt-1">
              {currentDate}
            </Text>
          </View>

          <TouchableOpacity
            onPress={() => navigation?.navigate("Settings")}
            className="w-11 h-11 rounded-full bg-blue-600 justify-center items-center shadow-md"
          >
            <Text className="text-white font-bold text-base">
              {userInitial}
            </Text>
          </TouchableOpacity>
        </View>

        {/* Jadwal Terdekat */}
        <View className="bg-blue-600 p-5 rounded-2xl mb-6 shadow-lg shadow-blue-500/20">
          <View className="flex-row justify-between items-center mb-2">
            <Text className="text-xs font-bold text-blue-100 tracking-wider">
              JADWAL TERDEKAT
            </Text>

            {nextSchedule && (
              <View className="bg-white/20 px-2.5 py-1 rounded-full">
                <Text className="text-[10px] font-bold text-white uppercase">
                  {nextSchedule.type}
                </Text>
              </View>
            )}
          </View>

          {nextSchedule ? (
            <>
              <Text className="text-2xl font-bold text-white mt-1">
                {nextSchedule.name}
              </Text>

              <Text className="text-sm font-medium text-blue-100 mt-1">
                🗓 {nextSchedule.hari}, {nextSchedule.start} -{" "}
                {nextSchedule.end}
              </Text>

              <Text className="text-xs text-white/90 mt-2">
                📍 {nextSchedule.ruangan}
              </Text>
            </>
          ) : (
            <Text className="text-sm text-blue-100 mt-1">
              Belum ada jadwal tersimpan.
            </Text>
          )}
        </View>

        {/* Asisten AI */}
        <TouchableOpacity
          onPress={() => navigation?.navigate("Chatbot")}
          className="bg-white border border-blue-200 rounded-2xl p-4 mb-6 flex-row items-center shadow-sm active:bg-blue-50"
        >
          <View className="w-10 h-10 rounded-xl bg-blue-600 justify-center items-center mr-3">
            <Text className="text-xl">🤖</Text>
          </View>

          <View className="flex-1">
            <Text className="text-sm font-bold text-blue-900">
              Tanya Asisten AI
            </Text>

            <Text className="text-xs text-blue-600 mt-0.5">
              Tanyakan jadwal atau saldo otomatis
            </Text>
          </View>

          <Text className="text-xl font-bold text-blue-600">
            ›
          </Text>
        </TouchableOpacity>

        {/* Fitur Pro: Akademik & Ekspor */}
        <View className="flex-row gap-3 mb-6">
          <TouchableOpacity
            onPress={() => navigation?.navigate("Academic")}
            className="flex-1 bg-white border border-blue-200 rounded-2xl p-4 shadow-sm active:bg-blue-50"
          >
            <Text className="text-2xl">📊</Text>
            <Text className="mt-2 text-sm font-bold text-blue-900">
              Kalkulator IPK
            </Text>
            <Text className="mt-1 text-[11px] text-blue-600">
              Hitung IPK & rencana studi
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={openExport}
            className="flex-1 bg-white border border-blue-200 rounded-2xl p-4 shadow-sm active:bg-blue-50"
          >
            <Text className="text-2xl">📤</Text>
            <Text className="mt-2 text-sm font-bold text-blue-900">
              Ekspor Data
            </Text>
            <Text className="mt-1 text-[11px] text-blue-600">
              Jadwal & keuangan PDF/CSV
            </Text>
          </TouchableOpacity>
        </View>

        {/* Ringkasan Keuangan */}
        <View className="bg-white rounded-2xl p-4 mb-6 border border-blue-100 shadow-sm">
          <View className="flex-row justify-between items-center mb-3">
            <Text className="text-sm font-bold text-slate-800">
              Saldo Keuangan
            </Text>

            <TouchableOpacity
              onPress={() => navigation?.navigate("Finance")}
            >
              <Text className="text-xs font-semibold text-blue-600">
                Detail ›
              </Text>
            </TouchableOpacity>
          </View>

          <Text className="text-2xl font-extrabold text-blue-600">
            Rp {totalSaldo.toLocaleString("id-ID")}
          </Text>

          <View className="flex-row justify-between mt-3 pt-3 border-t border-slate-100">
            <Text className="text-xs text-slate-500">
              Pemasukan:{" "}
              <Text className="font-bold text-blue-600">
                +Rp {totalPemasukan.toLocaleString("id-ID")}
              </Text>
            </Text>

            <Text className="text-xs text-slate-500">
              Pengeluaran:{" "}
              <Text className="font-bold text-slate-700">
                -Rp {totalPengeluaran.toLocaleString("id-ID")}
              </Text>
            </Text>
          </View>
        </View>
      </ScrollView>

      <ExportMenu
        visible={exportVisible}
        title="Ekspor Data"
        onClose={() => setExportVisible(false)}
        options={[
          {
            label: "Jadwal · PDF",
            description: "Daftar jadwal rapi untuk dicetak",
            icon: "📅",
            onPress: () => void handleExport("schedule", "pdf"),
          },
          {
            label: "Jadwal · CSV",
            description: "Jadwal untuk Excel / Sheets",
            icon: "📊",
            onPress: () => void handleExport("schedule", "csv"),
          },
          {
            label: "Keuangan · PDF",
            description: "Laporan saldo & transaksi",
            icon: "💰",
            onPress: () => void handleExport("finance", "pdf"),
          },
          {
            label: "Keuangan · CSV",
            description: "Transaksi untuk Excel / Sheets",
            icon: "📈",
            onPress: () => void handleExport("finance", "csv"),
          },
        ]}
      />
    </SafeAreaView>
  );
}