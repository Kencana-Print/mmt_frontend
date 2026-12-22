// Server meminta alasan (409 ALASAN_KOREKSI) saat LHK Mesin yang sudah masuk approval berubah,
// atau saat qty LHK Approval dibuat berbeda dari LHK Mesin. Minta alasan lalu kirim ulang.
interface PerubahanKoreksi {
  spk: string;
  qtyLama: number;
  qtyBaru: number;
  approval?: string;
}

const ringkas = (p: PerubahanKoreksi[]) =>
  p
    .map(
      (x) =>
        `${x.spk}: ${x.qtyLama} → ${x.qtyBaru}${x.approval ? ` (approval ${x.approval})` : ""}`,
    )
    .join("\n");

export async function kirimDenganAlasan<T>(
  kirim: (alasan?: string) => Promise<T>,
): Promise<T> {
  try {
    return await kirim();
  } catch (e: any) {
    const d = e?.response?.data;
    if (e?.response?.status === 409 && d?.code === "ALASAN_KOREKSI") {
      const alasan = window.prompt(
        `${d.message}\n\n${ringkas(d.perubahan || [])}\n\nAlasan perubahan:`,
      );
      if (alasan && alasan.trim()) return await kirim(alasan.trim());
    }
    throw e;
  }
}
