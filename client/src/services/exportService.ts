import { Platform } from "react-native";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { File, Paths } from "expo-file-system";

import type { ScheduleItem } from "../types/schedule";
import type { FinanceItem } from "../types/finance";
import { formatDisplayDate, toISODate } from "../utils/finance";

const rupiah = (value: number) => `Rp ${value.toLocaleString("id-ID")}`;

const escapeHtml = (value: string | number): string =>
  String(value)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");

const csvCell = (value: string | number): string =>
  `"${String(value).replace(/"/g, '""')}"`;

const csvRows = (rows: (string | number)[][]): string =>
  rows.map((row) => row.map(csvCell).join(",")).join("\r\n");

const htmlDocument = (title: string, body: string): string => `
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      body { font-family: Helvetica, Arial, sans-serif; color: #0f172a; margin: 32px; }
      h1 { font-size: 20px; margin-bottom: 4px; }
      h2 { font-size: 14px; margin-top: 24px; border-bottom: 1px solid #cbd5e1; padding-bottom: 4px; }
      p.sub { color: #64748b; font-size: 11px; margin-top: 0; }
      table { width: 100%; border-collapse: collapse; margin-top: 8px; font-size: 11px; }
      th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: left; }
      th { background: #eff6ff; }
      .summary { margin-top: 12px; font-size: 12px; }
      .summary div { margin-bottom: 4px; }
    </style>
  </head>
  <body>
    <h1>${escapeHtml(title)}</h1>
    <p class="sub">Dicetak pada ${escapeHtml(toISODate())}</p>
    ${body}
  </body>
</html>`;

function downloadOnWeb(content: string, mime: string, filename: string): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");

  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

async function printHtml(html: string, filename: string): Promise<void> {
  // expo-print hanya menyediakan window.print() di web, jadi buka jendela
  // baru agar dialog cetak (Save as PDF) menampilkan laporan yang benar.
  if (Platform.OS === "web") {
    const win = window.open("", "_blank");

    if (!win) {
      downloadOnWeb(html, "text/html", `${filename}.html`);
      return;
    }

    win.document.write(html);
    win.document.close();
    win.focus();
    win.print();
    return;
  }

  // Di native, printAsync membuka dialog cetak sistem yang bisa gagal/tertutup.
  // Lebih aman: buat file PDF, lalu bagikan lewat share sheet.
  const result = await Print.printToFileAsync({ html });

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(result.uri, {
      mimeType: "application/pdf",
      dialogTitle: `${filename}.pdf`,
    });
  }
}

async function saveAndShareCsv(content: string, filename: string): Promise<void> {
  if (Platform.OS === "web") {
    downloadOnWeb(content, "text/csv;charset=utf-8", filename);
    return;
  }

  const file = new File(Paths.cache, filename);
  await file.write(content);

  if (await Sharing.isAvailableAsync()) {
    await Sharing.shareAsync(file.uri, {
      mimeType: "text/csv",
      dialogTitle: filename,
    });
  }
}

export async function exportSchedulePDF(schedules: ScheduleItem[]): Promise<void> {
  const grouped = ["Senin", "Selasa", "Rabu", "Kamis", "Jumat", "Sabtu", "Minggu"]
    .map((hari) => {
      const items = schedules.filter((item) => item.hari === hari);

      if (items.length === 0) return "";

      const rows = items
        .map(
          (item) => `<tr>
            <td>${escapeHtml(item.name)}</td>
            <td>${escapeHtml(item.start)} - ${escapeHtml(item.end)}</td>
            <td>${escapeHtml(item.class || "-")}</td>
            <td>${escapeHtml(item.dosen || "-")}</td>
            <td>${escapeHtml(item.ruangan)}</td>
          </tr>`,
        )
        .join("");

      return `<h2>${hari}</h2><table><tr><th>Mata Kuliah / Kegiatan</th><th>Jam</th><th>Kelas</th><th>Dosen</th><th>Ruangan</th></tr>${rows}</table>`;
    })
    .join("");

  const body =
    grouped ||
    "<p>Belum ada jadwal yang tersimpan.</p>";

  await printHtml(
    htmlDocument("Jadwal Kampus", body),
    `jadwal-kampus-${toISODate()}`,
  );
}

export async function exportScheduleCSV(schedules: ScheduleItem[]): Promise<void> {
  const rows: (string | number)[][] = [
    ["Nama", "Jenis", "Hari", "Jam Mulai", "Jam Selesai", "Kelas", "Dosen", "Ruangan"],
    ...schedules.map((item) => [
      item.name,
      item.type,
      item.hari,
      item.start,
      item.end,
      item.class,
      item.dosen,
      item.ruangan,
    ]),
  ];

  await saveAndShareCsv(
    csvRows(rows),
    `jadwal-kampus-${toISODate()}.csv`,
  );
}

export async function exportFinancePDF(finances: FinanceItem[]): Promise<void> {
  const pemasukan = finances
    .filter((item) => item.type === "pemasukan")
    .reduce((total, item) => total + item.amount, 0);
  const pengeluaran = finances
    .filter((item) => item.type === "pengeluaran")
    .reduce((total, item) => total + item.amount, 0);

  const rows = finances
    .map(
      (item) => `<tr>
        <td>${escapeHtml(formatDisplayDate(item.date))}</td>
        <td>${escapeHtml(item.title)}</td>
        <td>${escapeHtml(item.kategori)}</td>
        <td>${item.type === "pemasukan" ? "Pemasukan" : "Pengeluaran"}</td>
        <td>${escapeHtml(rupiah(item.amount))}</td>
      </tr>`,
    )
    .join("");

  const body = `
    <div class="summary">
      <div>Total pemasukan: <strong>${escapeHtml(rupiah(pemasukan))}</strong></div>
      <div>Total pengeluaran: <strong>${escapeHtml(rupiah(pengeluaran))}</strong></div>
      <div>Total saldo: <strong>${escapeHtml(rupiah(pemasukan - pengeluaran))}</strong></div>
    </div>
    <h2>Riwayat Transaksi</h2>
    <table>
      <tr><th>Tanggal</th><th>Keterangan</th><th>Kategori</th><th>Jenis</th><th>Nominal</th></tr>
      ${rows}
    </table>`;

  await printHtml(
    htmlDocument("Laporan Keuangan", body),
    `laporan-keuangan-${toISODate()}`,
  );
}

export async function exportFinanceCSV(finances: FinanceItem[]): Promise<void> {
  const rows: (string | number)[][] = [
    ["Tanggal", "Keterangan", "Kategori", "Jenis", "Nominal"],
    ...finances.map((item) => [
      item.date,
      item.title,
      item.kategori,
      item.type,
      item.amount,
    ]),
  ];

  await saveAndShareCsv(
    csvRows(rows),
    `laporan-keuangan-${toISODate()}.csv`,
  );
}
