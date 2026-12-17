import React from "react";
import { Modal, Text, TouchableOpacity, View } from "react-native";

export interface ExportOption {
  label: string;
  description: string;
  icon: string;
  onPress: () => void;
}

interface ExportMenuProps {
  visible: boolean;
  title: string;
  options: ExportOption[];
  onClose: () => void;
}

export default function ExportMenu({
  visible,
  title,
  options,
  onClose,
}: ExportMenuProps) {
  return (
    <Modal
      visible={visible}
      animationType="slide"
      transparent
      onRequestClose={onClose}
    >
      <View className="flex-1 justify-end bg-black/40">
        <View className="bg-white p-6 rounded-t-3xl border-t border-blue-100">
          <Text className="text-lg font-bold text-slate-900">{title}</Text>
          <Text className="mt-1 text-xs text-slate-500">
            Pilih data dan format file yang ingin dibagikan.
          </Text>

          <View className="mt-4 gap-2">
            {options.map((option) => (
              <TouchableOpacity
                key={option.label}
                onPress={option.onPress}
                className="rounded-xl border border-blue-200 bg-blue-50 p-4 flex-row items-center"
              >
                <Text className="text-2xl mr-3">{option.icon}</Text>
                <View>
                  <Text className="text-sm font-bold text-blue-900">
                    {option.label}
                  </Text>
                  <Text className="text-[11px] text-blue-700">
                    {option.description}
                  </Text>
                </View>
              </TouchableOpacity>
            ))}
          </View>

          <TouchableOpacity
            onPress={onClose}
            className="mt-5 bg-slate-100 py-3 rounded-xl items-center"
          >
            <Text className="font-bold text-slate-600 text-sm">Batal</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}
