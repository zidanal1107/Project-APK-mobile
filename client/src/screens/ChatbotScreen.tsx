import React, {
  useCallback,
  useState,
  useRef,
  useEffect,
} from "react";
import {
  View,
  Text,
  ScrollView,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  Keyboard,
  Platform,
  ActivityIndicator,
  Modal,
  Alert,
} from "react-native";
import {
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { useFocusEffect } from "@react-navigation/native";

import { useApp } from "../context/AppContext";
import {
  PaymentRequiredError,
  sendChatMessage,
} from "../services/chatService";
import { useAuth } from "../context/AuthContext";
import type { PaymentPlan } from "../types/auth";

// Ubah ke true jika layar ini berada di dalam bottom tab navigator
// (tab bar sudah mengurus safe area bawah, jadi tidak perlu padding tambahan).
const HAS_TAB_BAR = false;

// Server hanya menerima history maks. 20 pesan dan pesan maks. 5000 karakter.
const MAX_HISTORY_MESSAGES = 20;
const MAX_MESSAGE_LENGTH = 4900;
const MAX_INPUT_LENGTH = 2000;

const PLAN_OPTIONS: { id: PaymentPlan; label: string; keterangan: string }[] = [
  { id: "1_bulan", label: "1 Bulan", keterangan: "Akses AI selama satu bulan" },
  { id: "1_tahun", label: "1 Tahun", keterangan: "Akses AI selama satu tahun" },
];

const planLabel = (plan: PaymentPlan | null): string =>
  PLAN_OPTIONS.find((option) => option.id === plan)?.label ?? "Paket AI";

type ChatMessage = {
  id: string;
  sender: "user" | "bot";
  text: string;
};

export default function ChatbotScreen() {
  const { schedules, finances, refresh } = useApp();
  const { user, refreshUser } = useAuth();
  const insets = useSafeAreaInsets();

  // Status diambil dari AuthContext (sumbernya /auth/me), bukan dari client.
  // Flag lokal dipakai kalau server membalas 403 saat masa aktif habis.
  const [paymentRequired, setPaymentRequired] = useState(false);
  const [paymentModalVisible, setPaymentModalVisible] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<PaymentPlan>("1_bulan");
  const [checkingStatus, setCheckingStatus] = useState(false);
  const isPaid = Boolean(user?.isPaid) && !paymentRequired;

  const displayName = user?.name || "Mahasiswa";
  const greetingText = isPaid
    ? `Halo, ${displayName}! Saya Asisten AI My Daily Campus 🎓. Ada yang bisa saya bantu terkait jadwal kuliah atau ringkasan keuangan kamu?`
    : `Halo, ${displayName}! Akses AI kamu belum aktif. Untuk sementara, kamu bisa melihat jadwal dan keuangan memakai tombol di bawah. Aktifkan paket 1 bulan atau 1 tahun untuk berbicara dengan asisten AI.`;

  const scrollViewRef = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const messageIdCounter = useRef(0);

  const nextId = () => `${Date.now()}-${messageIdCounter.current++}`;

  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: "1",
      sender: "bot",
      text: greetingText,
    },
  ]);

  // `user` bisa termuat setelah komponen mount. Perbarui sapaan tanpa
  // menghapus percakapan yang sudah berjalan.
  useEffect(() => {
    setMessages((prev) => {
      const greeting = prev.find((msg) => msg.id === "1");
      if (!greeting || greeting.text === greetingText) return prev;

      return prev.map((msg) =>
        msg.id === "1" ? { ...msg, text: greetingText } : msg,
      );
    });
  }, [greetingText]);

  // Jika langganan renewed, kembalikan mode AI ke normal.
  useEffect(() => {
    if (user?.isPaid) {
      setPaymentRequired(false);
    }
  }, [user?.isPaid]);

  // Cek ulang status langganan dan data tiap kali tab Asisten dibuka,
  // supaya perubahan dari database langsung terlihat tanpa login ulang.
  useFocusEffect(
    useCallback(() => {
      void refreshUser();
      void refresh();
    }, [refreshUser, refresh]),
  );

  const [input, setInput] = useState("");
  const [isLoading, setIsLoading] = useState(false);
  const [keyboardVisible, setKeyboardVisible] = useState(false);

  // Lacak status keyboard agar padding bawah input menyesuaikan
  useEffect(() => {
    const showEvt =
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow";
    const hideEvt =
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide";

    const showSub = Keyboard.addListener(showEvt, () =>
      setKeyboardVisible(true),
    );
    const hideSub = Keyboard.addListener(hideEvt, () =>
      setKeyboardVisible(false),
    );

    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  // Padding bawah kotak input:
  // - keyboard terbuka  -> kecil (keyboard sudah menutupi home indicator)
  // - keyboard tertutup -> ikuti safe area (kecuali ada tab bar)
  const inputBottomPadding =
    keyboardVisible || HAS_TAB_BAR ? 12 : Math.max(insets.bottom, 12);

  // Perhitungan keuangan dari AppContext
  const totalPemasukan = finances
    .filter((f) => f.type === "pemasukan")
    .reduce((acc, curr) => acc + curr.amount, 0);

  const totalPengeluaran = finances
    .filter((f) => f.type === "pengeluaran")
    .reduce((acc, curr) => acc + curr.amount, 0);

  const totalSaldo = totalPemasukan - totalPengeluaran;

  // Ringkasan untuk user belum bayar: dibuat lokal dari data AppContext,
  // tanpa memanggil Gemini.
  const formatScheduleSummary = (): string => {
    if (schedules.length === 0) {
      return "Belum ada jadwal yang tersimpan.";
    }

    const list = schedules
      .map(
        (s, index) =>
          `${index + 1}. ${s.name} (${s.type})\n` +
          `   Hari: ${s.hari}\n` +
          `   Waktu: ${s.start} - ${s.end}\n` +
          `   Kelas: ${s.class || "-"}\n` +
          `   Dosen: ${s.dosen || "-"}\n` +
          `   Ruangan: ${s.ruangan || "-"}`,
      )
      .join("\n\n");

    return `Berikut jadwal kamu (${schedules.length} item):\n\n${list}`;
  };

  const formatFinanceSummary = (): string => {
    const ringkasan =
      `Total pemasukan: Rp ${totalPemasukan.toLocaleString("id-ID")}\n` +
      `Total pengeluaran: Rp ${totalPengeluaran.toLocaleString("id-ID")}\n` +
      `Total saldo: Rp ${totalSaldo.toLocaleString("id-ID")}`;

    if (finances.length === 0) {
      return `${ringkasan}\n\nBelum ada transaksi yang tersimpan.`;
    }

    const transaksi = finances
      .slice(0, 5)
      .map(
        (f) =>
          `- ${f.title}: ${f.type === "pemasukan" ? "+" : "-"}Rp ${f.amount.toLocaleString("id-ID")} (${f.date})`,
      )
      .join("\n");

    return `${ringkasan}\n\nTransaksi terbaru:\n${transaksi}`;
  };

  const showLimitedSummary = (label: string, summary: string) => {
    if (isLoading || isPaid) return;

    setMessages((prev) => [
      ...prev,
      { id: nextId(), sender: "user", text: label },
      { id: nextId(), sender: "bot", text: summary },
    ]);
  };

  // Aktivasi dilakukan manual lewat database, jadi tombol ini hanya
  // mengecek ulang status akun setelah user menyelesaikan pembayaran.
  const handleCheckPayment = async () => {
    if (checkingStatus) return;

    setCheckingStatus(true);

    try {
      const profile = await refreshUser();

      if (profile?.isPaid) {
        setPaymentRequired(false);
        setPaymentModalVisible(false);
        Alert.alert(
          "Paket aktif",
          `${planLabel(profile.paymentPlan)} sudah aktif. Asisten AI siap dipakai.`,
        );
      } else {
        Alert.alert(
          "Belum aktif",
          "Status pembayaran belum terdeteksi. Pastikan admin sudah mengaktifkan paket untuk akun kamu, lalu coba lagi.",
        );
      }
    } finally {
      setCheckingStatus(false);
    }
  };

  const sendMessage = async (customText?: string) => {
    const textToSend = (customText ?? input).trim();

    if (!textToSend || isLoading || !isPaid) return;

    const userMsg: ChatMessage = {
      id: nextId(),
      sender: "user",
      text: textToSend,
    };

    // Filter history agar tidak diawali pesan bot/greeting & mengabaikan pesan error
    const recentHistory = messages
      .filter((msg) => !msg.id.includes("error"))
      .map((msg) => ({
        role: msg.sender === "user" ? ("user" as const) : ("model" as const),
        text: msg.text,
      }))
      .filter((msg, index) => {
        if (index === 0 && msg.role === "model") return false;
        return true;
      })
      // Ambil hanya percakapan terakhir agar tidak melewati batas server.
      .slice(-MAX_HISTORY_MESSAGES);

    // Setelah dipotong, history bisa mulai dengan jawaban bot. Buang itu agar
    // urutan tetap user -> model saat dikirim ke Gemini.
    const firstUserIndex = recentHistory.findIndex(
      (msg) => msg.role === "user",
    );
    const history =
      firstUserIndex === -1 ? [] : recentHistory.slice(firstUserIndex);

    setMessages((prev) => [...prev, userMsg]);
    setInput("");
    setIsLoading(true);

    // Buat konteks dari data aplikasi yang tersedia.
    const scheduleContext =
      schedules.length === 0
        ? "Belum ada jadwal yang tersimpan."
        : schedules
            .slice(0, 15)
            .map(
              (s) =>
                `- ${s.name}
                Jenis: ${s.type}
                Hari: ${s.hari}
                Waktu: ${s.start} - ${s.end}
                Kelas: ${s.class || "-"}
                Dosen: ${s.dosen || "-"}
                Lokasi: ${s.ruangan}`,
            )
            .join("\n\n");

    const financeContext =
      `Total pemasukan: Rp ${totalPemasukan.toLocaleString("id-ID")}\n` +
      `Total pengeluaran: Rp ${totalPengeluaran.toLocaleString("id-ID")}\n` +
      `Total saldo: Rp ${totalSaldo.toLocaleString("id-ID")}\n` +
      (finances.length === 0
        ? "Belum ada transaksi yang tersimpan."
        : "Transaksi terbaru:\n" +
          finances
            .slice(0, 5)
            .map(
              (f) =>
                `- ${f.title}, kategori ${f.kategori || "Lainnya"}, jenis ${f.type}, nominal Rp ${f.amount.toLocaleString("id-ID")}, tanggal ${f.date}`,
            )
            .join("\n"));

    // Pertanyaan tetap utuh di akhir; konteks dipotong bila terlalu panjang
    // supaya total pesan tidak melewati batas 5000 karakter di server.
    const questionBlock = `PERTANYAAN PENGGUNA:\n${textToSend}`;
    const contextBlock = `DATA JADWAL KULIAH:\n${scheduleContext}\n\nDATA KEUANGAN:\n${financeContext}`;
    const maxContextLength = MAX_MESSAGE_LENGTH - questionBlock.length - 2;
    const trimmedContext =
      contextBlock.length > maxContextLength
        ? `${contextBlock.slice(0, Math.max(0, maxContextLength - 20))}\n\n... (data dipotong)`
        : contextBlock;

    const contextualMessage = `${trimmedContext}\n\n${questionBlock}`;

    try {
      const answer = await sendChatMessage(contextualMessage, history);

      const botMsg: ChatMessage = {
        id: nextId(),
        sender: "bot",
        text: answer,
      };

      setMessages((prev) => [...prev, botMsg]);
    } catch (error) {
      console.error("Chatbot request error:", error);

      if (error instanceof PaymentRequiredError) {
        setPaymentRequired(true);
        setMessages((prev) => [
          ...prev,
          {
            id: nextId(),
            sender: "bot",
            text: `${error.message}\n\nKamu masih bisa mengecek jadwal dan keuangan lewat tombol di atas.`,
          },
        ]);
        return;
      }

      const errorText =
        error instanceof Error
          ? error.message
          : "Terjadi kesalahan yang tidak diketahui.";

      const errorMsg: ChatMessage = {
        id: nextId(),
        sender: "bot",
        text: `Maaf, saya belum dapat terhubung ke AI.\n\nDetail: ${errorText}`,
      };

      setMessages((prev) => [...prev, errorMsg]);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    // edges={["top"]}: sisi bawah tidak diberi padding oleh SafeAreaView,
    // sehingga input menempel ke tepi bawah layar.
    <SafeAreaView
      edges={["top"]}
      style={{ flex: 1 }}
      className="flex-1 bg-blue-50/40"
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={{ flex: 1 }}
        className="flex-1"
      >
        {/* Header */}
        <View className="px-5 pt-4 pb-3 bg-white border-b border-blue-100 flex-row items-center">
          <View className="w-9 h-9 rounded-full bg-blue-600 justify-center items-center mr-3">
            <Text className="text-white text-base">
              {isPaid ? "🤖" : "🔒"}
            </Text>
          </View>

          <View>
            <Text className="text-base font-bold text-slate-900">
              My Daily Campus AI
            </Text>

            <Text className="text-xs text-blue-600 font-semibold">
              {isLoading
                ? "AI sedang berpikir..."
                : isPaid
                  ? "AI Assistant"
                  : "Mode terbatas"}
            </Text>
          </View>
        </View>

        {/* Preset Query Chips */}
        <View className="px-4 py-2.5 bg-white border-b border-blue-100 flex-row gap-2">
          <TouchableOpacity
            onPress={() => {
              if (isPaid) {
                setInput("");
                sendMessage("Cek jadwal kuliah saya");
              } else {
                showLimitedSummary("📅 Cek Jadwal", formatScheduleSummary());
              }
            }}
            disabled={isLoading}
            className="bg-blue-50 border border-blue-200 px-3 py-1.5 rounded-full active:bg-blue-100"
          >
            <Text className="text-xs font-semibold text-blue-700">
              📅 Cek Jadwal
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            onPress={() => {
              if (isPaid) {
                setInput("");
                sendMessage("Berapa sisa saldo saya?");
              } else {
                showLimitedSummary("💰 Cek Saldo", formatFinanceSummary());
              }
            }}
            disabled={isLoading}
            className="bg-blue-50 border border-blue-200 px-3 py-1.5 rounded-full active:bg-blue-100"
          >
            <Text className="text-xs font-semibold text-blue-700">
              💰 Cek Saldo
            </Text>
          </TouchableOpacity>
        </View>

        {/* Informasi akses untuk user belum bayar */}
        {!isPaid && (
          <View className="mx-4 mt-3 rounded-xl border border-amber-200 bg-amber-50 p-3">
            <Text className="text-xs font-bold text-amber-900">
              Akses AI belum aktif
            </Text>
            <Text className="mt-1 text-xs leading-4 text-amber-800">
              Kamu bisa melihat jadwal dan keuangan lewat tombol di atas.
              Untuk bertanya bebas ke asisten AI, aktifkan paket 1 bulan
              atau 1 tahun melalui admin.
            </Text>
            {user?.paidUntil && (
              <Text className="mt-1 text-[11px] text-amber-700">
                Paket sebelumnya berlaku s/d{" "}
                {new Date(user.paidUntil).toLocaleDateString("id-ID")}
              </Text>
            )}
            <TouchableOpacity
              onPress={() => setPaymentModalVisible(true)}
              className="mt-2 self-start rounded-lg bg-amber-600 px-3 py-1.5 active:bg-amber-700"
            >
              <Text className="text-[11px] font-bold text-white">
                💳 Bayar / Aktifkan
              </Text>
            </TouchableOpacity>
          </View>
        )}

        {/* List Message */}
        <ScrollView
          ref={scrollViewRef}
          onContentSizeChange={() =>
            scrollViewRef.current?.scrollToEnd({ animated: true })
          }
          style={{ flex: 1 }}
          className="flex-1 px-4 pt-4"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: 16 }}
          keyboardShouldPersistTaps="handled"
        >
          {messages.map((msg) => (
            <View
              key={msg.id}
              className={`mb-3 max-w-[85%] p-3.5 rounded-2xl ${
                msg.sender === "user"
                  ? "bg-blue-600 self-end rounded-br-xs"
                  : "bg-white border border-blue-100 self-start rounded-bl-xs shadow-sm"
              }`}
            >
              <Text
                className={`text-sm ${
                  msg.sender === "user"
                    ? "text-white font-medium"
                    : "text-slate-800"
                }`}
              >
                {msg.text}
              </Text>
            </View>
          ))}

          {isLoading && (
            <View className="mb-3 self-start bg-white border border-blue-100 rounded-2xl p-3.5 flex-row items-center">
              <ActivityIndicator size="small" color="#2563EB" />
              <Text className="ml-2 text-xs text-slate-500">
                Asisten sedang berpikir...
              </Text>
            </View>
          )}
        </ScrollView>

        {/* Input Box: menempel di bawah layar */}
        {isPaid ? (
          <View
            className="px-3 pt-3 bg-white border-t border-blue-100 flex-row items-center gap-2"
            style={{ paddingBottom: inputBottomPadding }}
          >
            <TextInput
              value={input}
              onChangeText={setInput}
              placeholder="Tanyakan jadwal atau keuangan..."
              placeholderTextColor="#94A3B8"
              className="flex-1 bg-blue-50/60 border border-blue-200 rounded-xl px-4 py-2.5 text-sm text-slate-900"
              style={{ maxHeight: 120 }}
              editable={!isLoading}
              multiline
              maxLength={MAX_INPUT_LENGTH}
              returnKeyType="send"
              onSubmitEditing={() => sendMessage()}
              blurOnSubmit={false}
            />

            <TouchableOpacity
              onPress={() => sendMessage()}
              disabled={isLoading || !input.trim()}
              className={`px-4 py-2.5 rounded-xl justify-center items-center ${
                isLoading || !input.trim() ? "bg-blue-300" : "bg-blue-600"
              }`}
            >
              <Text className="text-white font-bold text-sm">
                {isLoading ? "..." : "Kirim"}
              </Text>
            </TouchableOpacity>
          </View>
        ) : (
          <TouchableOpacity
            onPress={() => setPaymentModalVisible(true)}
            className="px-3 pt-3 bg-white border-t border-blue-100 flex-row items-center"
            style={{ paddingBottom: inputBottomPadding }}
          >
            <View className="flex-1 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5">
              <Text className="text-xs text-amber-800">
                Aktifkan paket 1 bulan / 1 tahun untuk bertanya ke asisten AI.
              </Text>
            </View>
            <View className="ml-2 rounded-xl bg-amber-600 px-4 py-2.5 justify-center items-center">
              <Text className="text-white font-bold text-xs">Bayar</Text>
            </View>
          </TouchableOpacity>
        )}
      </KeyboardAvoidingView>

      {/* Modal pembayaran / aktivasi paket AI */}
      <Modal
        visible={paymentModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setPaymentModalVisible(false)}
      >
        <View className="flex-1 justify-end bg-black/40">
          <View className="bg-white p-6 rounded-t-3xl border-t border-blue-100">
            <Text className="text-lg font-bold text-slate-900">
              Aktifkan Asisten AI
            </Text>
            <Text className="mt-1 text-xs leading-4 text-slate-500">
              Pilih paket, lalu lakukan pembayaran dan aktivasi lewat admin.
              Setelah aktif, cek status di halaman ini.
            </Text>

            <View className="mt-4 gap-2">
              {PLAN_OPTIONS.map((option) => {
                const selected = selectedPlan === option.id;

                return (
                  <TouchableOpacity
                    key={option.id}
                    onPress={() => setSelectedPlan(option.id)}
                    className={`rounded-xl border p-3 flex-row items-center ${
                      selected
                        ? "border-blue-600 bg-blue-50"
                        : "border-slate-200 bg-white"
                    }`}
                  >
                    <View
                      className={`w-5 h-5 rounded-full border items-center justify-center mr-3 ${
                        selected
                          ? "border-blue-600"
                          : "border-slate-300"
                      }`}
                    >
                      {selected && (
                        <View className="w-2.5 h-2.5 rounded-full bg-blue-600" />
                      )}
                    </View>
                    <View>
                      <Text className="text-sm font-bold text-slate-900">
                        Paket {option.label}
                      </Text>
                      <Text className="text-[11px] text-slate-500">
                        {option.keterangan}
                      </Text>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </View>

            <View className="mt-4 rounded-xl bg-amber-50 border border-amber-200 p-3">
              <Text className="text-[11px] font-bold text-amber-900">
                Cara aktivasi
              </Text>
              <Text className="mt-1 text-[11px] leading-4 text-amber-800">
                {`1. Pilih paket di atas.\n2. Hubungi admin untuk pembayaran dan aktivasi akun.\n3. Tekan "Sudah bayar, cek status".`}
              </Text>
            </View>

            <View className="mt-5 flex-row gap-3">
              <TouchableOpacity
                onPress={() => setPaymentModalVisible(false)}
                disabled={checkingStatus}
                className="flex-1 bg-slate-100 py-3 rounded-xl items-center"
              >
                <Text className="font-bold text-slate-600 text-sm">
                  Batal
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                onPress={handleCheckPayment}
                disabled={checkingStatus}
                className="flex-1 bg-blue-600 py-3 rounded-xl items-center"
              >
                {checkingStatus ? (
                  <ActivityIndicator size="small" color="#FFFFFF" />
                ) : (
                  <Text className="font-bold text-white text-sm">
                    Sudah bayar, cek status
                  </Text>
                )}
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}
