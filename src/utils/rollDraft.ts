/** Pesan tolak bila roll masih dipakai LHK DRAFT lain; null bila boleh dipakai. */
export const pesanRollDraft = (
  info: { Lhk_Draft?: string[] } | null | undefined,
  nomorSendiri?: string,
): string | null => {
  const lain = (info?.Lhk_Draft || []).filter((n) => n !== nomorSendiri);
  return lain.length
    ? `⛔ Roll masih dipakai LHK ${lain.join(", ")} (DRAFT)! Silahkan Simpan Hasil / Posted LHK tersebut terlebih dahulu.`
    : null;
};
