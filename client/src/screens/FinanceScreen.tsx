import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  Platform,
} from "react-native";

import { SafeAreaView } from "react-native-safe-area-context";

import { useApp, type FinanceItem } from "../context/AppContext";
import { useAuth } from "../context/AuthContext";
import ExportMenu from "../components/ExportMenu";
import {
  exportFinanceCSV,
  exportFinancePDF,
} from "../services/exportService";

import BalanceCard from "../components/finance/BalanceCard";
import FinanceActions from "../components/finance/FinanceActions";
import FinanceFilter from "../components/finance/FinanceFilter";
import TransactionList from "../components/finance/TransactionList";
import FinanceFormModal from "../components/finance/FinanceFormModal";
import FinanceHeader from "../components/finance/FinanceHeader";

type TransactionType = "semua" | "pemasukan" | "pengeluaran";

export default function FinanceScreen() {
  const {
    finances,
    addFinance,
    updateFinance,
    deleteFinance,
    isLoading,
    error,
    refresh,
  } = useApp();
  const { user } = useAuth();

  const [exportVisible, setExportVisible] = useState(false);

  // Filter State
  const [filter, setFilter] = useState<TransactionType>("semua");

  // Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [editingItem, setEditingItem] = useState<FinanceItem | null>(null);

  const [transactionType, setTransactionType] = useState<
    "pemasukan" | "pengeluaran"
  >("pemasukan");

  // Membuka modal tambah transaksi
  const openAddModal = (type: "pemasukan" | "pengeluaran") => {
    setEditingItem(null);
    setTransactionType(type);
    setModalVisible(true);
  };

  // Membuka modal edit transaksi
  const openEditModal = (item: FinanceItem) => {
    setEditingItem(item);
    setTransactionType(item.type);
    setModalVisible(true);
  };

  // Menyimpan transaksi baru atau memperbarui transaksi lama
  const handleSaveFinance = async (data: {
    title: string;
    amount: number;
    type: "pemasukan" | "pengeluaran";
    kategori: string;
    date: string;
  }) => {
    if (editingItem) {
      await updateFinance(editingItem.id, data);
    } else {
      await addFinance(data);
    }
  };

  // Menghapus transaksi
  const handleDelete = (id: string) => {
    if (Platform.OS === "web") {
      if (
        window.confirm(
          "Apakah kamu yakin ingin menghapus catatan transaksi ini?"
        )
      ) {
        deleteFinance(id);
      }
    } else {
      Alert.alert(
        "Hapus Transaksi",
        "Apakah kamu yakin ingin menghapus catatan transaksi ini?",
        [
          {
            text: "Batal",
            style: "cancel",
          },
          {
            text: "Hapus",
            style: "destructive",
            onPress: () => deleteFinance(id),
          },
        ]
      );
    }
  };

  // Menghitung total pemasukan
  const totalPemasukan = finances
    .filter((item) => item.type === "pemasukan")
    .reduce((total, item) => total + item.amount, 0);

  // Menghitung total pengeluaran
  const totalPengeluaran = finances
    .filter((item) => item.type === "pengeluaran")
    .reduce((total, item) => total + item.amount, 0);

  // Menghitung saldo
  const totalSaldo = totalPemasukan - totalPengeluaran;

  // Memfilter transaksi
  const filteredFinances = finances.filter((item) => {
    if (filter === "pemasukan") {
      return item.type === "pemasukan";
    }

    if (filter === "pengeluaran") {
      return item.type === "pengeluaran";
    }

    return true;
  });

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

  const handleExport = async (format: "pdf" | "csv") => {
    setExportVisible(false);

    try {
      if (format === "pdf") await exportFinancePDF(finances);
      else await exportFinanceCSV(finances);
    } catch (error) {
      console.error("Gagal mengekspor keuangan:", error);
      Alert.alert(
        "Gagal",
        `Transaksi tidak berhasil diekspor: ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  };

  return (
    <SafeAreaView className="flex-1 bg-blue-50/40">
      {/* Header */}
      <FinanceHeader onExport={openExport} />

      <ScrollView
        className="flex-1 px-5 pt-4"
        showsVerticalScrollIndicator={false}
      >
        {/* Status sinkronisasi */}
        {isLoading ? (
          <View className="mb-3 flex-row items-center gap-2">
            <ActivityIndicator size="small" color="#2563EB" />
            <Text className="text-[11px] text-slate-500">
              Menyinkronkan data...
            </Text>
          </View>
        ) : null}

        {error ? (
          <View className="mb-3 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2">
            <Text className="text-[11px] text-amber-800">{error}</Text>
            <TouchableOpacity
              onPress={() => void refresh()}
              className="mt-1 self-start"
            >
              <Text className="text-[11px] font-bold text-amber-900">
                Coba sinkron ulang
              </Text>
            </TouchableOpacity>
          </View>
        ) : null}

        {/* Saldo */}
        <BalanceCard
          totalSaldo={totalSaldo}
          totalPemasukan={totalPemasukan}
          totalPengeluaran={totalPengeluaran}
        />

        {/* Tombol Tambah Transaksi */}
        <FinanceActions
          onAddIncome={() => openAddModal("pemasukan")}
          onAddExpense={() => openAddModal("pengeluaran")}
        />

        {/* Filter Transaksi */}
        <FinanceFilter
          filter={filter}
          onChangeFilter={setFilter}
        />

        {/* Daftar Transaksi */}
        <TransactionList
          transactions={filteredFinances}
          onEdit={openEditModal}
          onDelete={handleDelete}
        />
      </ScrollView>

      {/* Modal Tambah dan Edit Transaksi */}
      <FinanceFormModal
        visible={modalVisible}
        editingItem={editingItem}
        transactionType={transactionType}
        onClose={() => setModalVisible(false)}
        onSave={handleSaveFinance}
      />

      <ExportMenu
        visible={exportVisible}
        title="Ekspor Keuangan"
        onClose={() => setExportVisible(false)}
        options={[
          {
            label: "PDF",
            description: "Laporan saldo & transaksi",
            icon: "📄",
            onPress: () => void handleExport("pdf"),
          },
          {
            label: "CSV",
            description: "Transaksi untuk Excel / Sheets",
            icon: "📊",
            onPress: () => void handleExport("csv"),
          },
        ]}
      />
    </SafeAreaView>
  );
}