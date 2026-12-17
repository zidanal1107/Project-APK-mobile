import React from "react";
import { View, Text, TouchableOpacity } from "react-native";

interface FinanceHeaderProps {
  onExport: () => void;
}

export default function FinanceHeader({ onExport }: FinanceHeaderProps) {
  return (
    <View className="px-5 pt-4 pb-3 bg-white border-b border-blue-100 flex-row justify-between items-center">
      <View>
        <Text className="text-2xl font-bold text-slate-900">
          Catatan Keuangan
        </Text>

        <Text className="text-xs text-blue-600 font-medium mt-0.5">
          Pantau arus kas & kategori transaksi
        </Text>
      </View>

      <TouchableOpacity
        onPress={onExport}
        className="border border-blue-200 bg-white px-3 py-2 rounded-xl active:bg-blue-50"
      >
        <Text className="text-blue-600 font-bold text-xs">Ekspor</Text>
      </TouchableOpacity>
    </View>
  );
}
