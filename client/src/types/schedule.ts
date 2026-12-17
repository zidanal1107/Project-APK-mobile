export interface ScheduleItem {
  id: string;
  name: string;
  start: string;
  end: string;
  class: string;
  dosen: string;
  ruangan: string;
  hari: string;
  jamDibuat: string;
  type: "akademik" | "non-akademik";

  // Hanya dipakai di perangkat untuk data yang belum tersinkron.
  pendingSync?: boolean;
  pendingDelete?: boolean;
}