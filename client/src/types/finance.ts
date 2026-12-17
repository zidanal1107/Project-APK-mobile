export interface FinanceItem {
  id: string;
  title: string;
  amount: number;
  type: "pemasukan" | "pengeluaran";
  kategori: string;
  date: string;

  // Hanya dipakai di perangkat untuk data yang belum tersinkron.
  pendingSync?: boolean;
  pendingDelete?: boolean;
}
