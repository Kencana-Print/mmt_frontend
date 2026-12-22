<template>
  <BaseBrowse
    title="LHK Cetak MMT"
    icon="mdi-printer-3d"
    :headers="masterHeaders"
    :items="masterData"
    :loading="loading.headers"
    v-model:selected="selected"
    v-model:expanded="expanded"
    :show-expand="true"
    v-model:filters="filters"
    v-model:startDate="filters.startDate"
    v-model:endDate="filters.endDate"
    item-value="Nomor"
    has-print
    :row-props="getRowProps"
    :summary-fields="[
      'JumlahOrder',
      'TotalCetak',
      'PanjangBahanAwal',
      'SisaMeterAkhir',
    ]"
    :summary-calculators="summaryCalculators"
    @refresh="fetchMasterData"
    @action:new="handleNewEdit('new')"
    @action:edit="handleEditClick"
    @action:delete="handleDelete"
    @action:print="handlePrint"
    @row-click="handleRowClick"
    @update:expanded="loadDetails"
  >
    <!-- Keterangan Warna Status di atas tabel -->
    <template #prepend-content>
      <div
        class="d-flex align-center px-4 py-2 bg-grey-lighten-4 mb-2 rounded text-caption"
      >
        <span class="font-weight-bold mr-4">Keterangan Status:</span>
        <span class="d-flex align-center mr-4">
          <span class="color-indicator bg-error rounded-circle mr-1"></span>
          Merah = Draft
        </span>
        <span class="d-flex align-center">
          <span class="color-indicator bg-black rounded-circle mr-1"></span>
          Hitam = Posted
        </span>
      </div>
    </template>

    <!-- Tombol Ekstra: Export Detail -->
    <template #extra-actions="{ isSingleSelected }">
      <v-btn
        size="x-small"
        color="info"
        :disabled="masterData.length === 0"
        @click="exportToExcel"
      >
        <v-icon start>mdi-download</v-icon> Export Detail
      </v-btn>
    </template>

    <!-- Filter Tambahan di Toolbar -->
    <template #filter-fields>
      <v-text-field
        v-model="filters.search"
        prepend-inner-icon="mdi-magnify"
        label="Cari Nama SPK / Nomor"
        density="compact"
        hide-details
        variant="outlined"
        clearable
        style="max-width: 300px"
        @keyup.enter="fetchMasterData"
      />
    </template>

    <!-- Custom Template Kolom Tabel Utama -->
    <template #item.Nomor="{ item }">
      <span
        :title="item.Nomor"
        class="font-weight-bold text-blue-darken-3 d-inline-block text-truncate"
        style="max-width: 100%"
        :class="getRowTextColor(item)"
      >
        {{ item.Nomor }}
      </span>
      <v-chip
        v-if="Number(item.Koreksi_Belum || 0) > 0"
        size="x-small"
        color="orange-darken-2"
        variant="flat"
        class="ml-2 font-weight-bold"
        title="LHK ini diubah setelah masuk LHK Approval Cetak dan belum ditarik ulang admin."
      >
        DIUBAH
      </v-chip>
    </template>

    <template #item.NomorSPK="{ item }">
      <span
        :title="item.NomorSPK"
        class="font-weight-medium d-inline-block text-truncate"
        style="max-width: 100%"
        :class="getRowTextColor(item)"
      >
        {{ truncateString(item.NomorSPK || "", 25) }}
      </span>
    </template>

    <template #item.StatusAcc="{ item }">
      <v-chip
        size="x-small"
        :color="item.StatusAcc === 'APPROVED' ? 'success' : 'grey-darken-1'"
        variant="flat"
        class="font-weight-bold"
        :title="
          item.NomorAcc
            ? `Sudah di-ACC di LHK Approval (${item.NomorAcc})`
            : 'Belum di-ACC di LHK Approval Cetak'
        "
      >
        <v-icon start size="12" v-if="item.StatusAcc === 'APPROVED'"
          >mdi-check-decagram</v-icon
        >
        <v-icon start size="12" v-else>mdi-clock-outline</v-icon>
        {{ item.StatusAcc === "APPROVED" ? "APPROVED" : "BELUM ACC" }}
      </v-chip>
    </template>

    <template #item.Tanggal="{ item }">
      {{ safeFormatDate(item.Tanggal) }}
    </template>

    <template #item.Status="{ item }">
      <v-chip
        size="x-small"
        :color="item.Status === 'POSTED' ? 'success' : 'warning'"
      >
        {{ item.Status || "DRAFT" }}
      </v-chip>
    </template>

    <template #item.cetak_meter="{ item }">
      <span :class="getRowTextColor(item)">{{
        formatMeter(Number(item.cetak_meter || 0))
      }}</span>
    </template>

    <template #item.pemakaian_bahan="{ item }">
      <span>{{ formatMeter(item.TotalCetak || 0) }} m</span>
    </template>

    <template #item.SisaMeterAkhir="{ item }">
      <span>{{ Number(item.SisaMeterAkhir || 0).toFixed(1) }}</span>
    </template>

    <template #item.status_bahan="{ item }">
      <span
        v-if="item.SisaMeterAkhir < 0"
        class="text-success font-weight-bold"
      >
        SURPLUS {{ Math.abs(item.SisaMeterAkhir).toFixed(1) }}m
      </span>
      <span
        v-else-if="item.SisaMeterAkhir > 0"
        class="text-orange font-weight-bold"
      >
        SISA {{ item.SisaMeterAkhir.toFixed(1) }}m
      </span>
      <span v-else class="text-grey font-weight-bold"> PAS </span>
    </template>

    <!-- Slot Expanded Content untuk Menampilkan Detail -->
    <template #expanded-content="{ item }">
      <div class="detail-container">
        <div class="detail-table-wrapper">
          <div v-if="isLoadingDetails(item.Nomor)" class="text-center pa-4">
            <v-progress-circular indeterminate size="20" />
            <span class="ml-2 text-caption">Memuat data...</span>
          </div>

          <v-data-table
            v-else-if="details[item.Nomor] && details[item.Nomor].length"
            :headers="detailHeaders"
            :items="details[item.Nomor]"
            density="compact"
            hide-default-footer
            :items-per-page="-1"
            class="detail-table border"
          >
            <template #item.totalcetak="{ value }">
              <strong class="total-bold">{{ value }}</strong>
            </template>
          </v-data-table>

          <div v-else class="text-center pa-4 text-caption">
            Data detail tidak ditemukan atau gagal dimuat.
          </div>
        </div>
      </div>
    </template>
  </BaseBrowse>
</template>

<script setup lang="ts">
import { ref, reactive, onMounted, computed, watch } from "vue";
import { useRouter } from "vue-router";
import { useToast } from "vue-toastification";
import { format, subDays, parseISO, isValid } from "date-fns";
import BaseBrowse from "@/components/BaseBrowse.vue";
import * as XLSX from "xlsx-js-style";
import api from "@/services/api";
import { kirimDenganAlasan } from "@/utils/koreksiAlasan";

interface LhkCetakHeader {
  Nomor: string;
  Tanggal?: string;
  Gudang?: string;
  Nama_Gudang?: string;
  Shift?: string;
  Operator?: string;
  StatusAcc?: string;
  NomorAcc?: string;
  Lengkap?: "Y" | "N";
  cetak_meter?: number;
  [key: string]: any;
}

interface LhkCetakDetail {
  Mesin?: string;
  Nomor_SPK?: string;
  Nama_SPK?: string;
  Panjang?: number;
  Lebar?: number;
  Jml_Order?: number;
  Jml_Cetak?: number;
  Nomor_lhk_mesin?: string;
  Operator?: string;
  Shift?: string;
  [key: string]: any;
}

type LhkCetakItem = LhkCetakHeader;

const API_BASE_URL = "/mmt/lhk-cetak";
const router = useRouter();
const toast = useToast();

const masterData = ref<LhkCetakHeader[]>([]);
const details = ref<Record<string, LhkCetakDetail[]>>({});
const loading = ref({ headers: true, details: false });
const loadingDetails = ref<Set<string>>(new Set());
const selected = ref<LhkCetakHeader[]>([]);
const expanded = ref<LhkCetakHeader[]>([]);

let filters = reactive({
  startDate: format(subDays(new Date(), 30), "yyyy-MM-dd"),
  endDate: format(new Date(), "yyyy-MM-dd"),
  search: "",
  mesin: [] as string[],
});

// Kalkulasi Grand Total khusus: JumlahOrder di-group by SPK agar SPK yang muncul di beberapa LHK hanya dihitung 1x
const summaryCalculators = {
  JumlahOrder: (items: LhkCetakHeader[]) => {
    const seenSpk = new Set<string>();
    let total = 0;
    for (const item of items) {
      const spk = String(item.NomorSPK || "").trim().toUpperCase();
      const qty = Number(item.JumlahOrder || 0);
      if (spk && spk !== "-") {
        if (!seenSpk.has(spk)) {
          seenSpk.add(spk);
          total += isNaN(qty) ? 0 : qty;
        }
      } else {
        total += isNaN(qty) ? 0 : qty;
      }
    }
    return total;
  },
};

// --- Headers ---
const masterHeaders = [
  {
    title: "",
    key: "data-table-expand",
    width: "44px",
    minWidth: "44px",
    maxWidth: "44px",
    sortable: false,
    fixed: true,
  },
  {
    title: "Nomor LHK",
    key: "Nomor",
    minWidth: "176px",
    width: "176px",
    fixed: true,
  },
  {
    title: "Nomor SPK",
    key: "NomorSPK",
    minWidth: "220px",
    width: "240px",
    fixed: true,
  },
  {
    title: "Status Approve",
    key: "StatusAcc",
    minWidth: "125px",
    width: "125px",
    align: "center",
  },
  {
    title: "Status",
    key: "Status",
    minWidth: "95px",
    width: "95px",
    align: "center",
  },
  {
    title: "Shift",
    key: "Shift",
    minWidth: "70px",
    width: "70px",
    align: "center",
  },
  {
    title: "Tanggal",
    key: "Tanggal",
    minWidth: "110px",
    width: "110px",
    align: "center",
  },
  {
    title: "Mesin",
    key: "Mesin",
    minWidth: "90px",
    width: "90px",
    align: "center",
  },
  { title: "Nama SPK", key: "NamaOrder", minWidth: "200px", width: "200px" },
  {
    title: "Panjang",
    key: "spk_panjang",
    align: "end",
    minWidth: "90px",
    width: "90px",
  },
  {
    title: "Lebar",
    key: "spk_lebar",
    align: "end",
    minWidth: "90px",
    width: "90px",
  },
  {
    title: "Jml Order",
    key: "JumlahOrder",
    align: "end",
    minWidth: "100px",
    width: "100px",
  },
  {
    title: "Jml Cetak",
    key: "TotalCetak",
    align: "end",
    minWidth: "100px",
    width: "100px",
  },
  {
    title: "Bahan Awal",
    key: "PanjangBahanAwal",
    align: "end",
    minWidth: "110px",
    width: "110px",
  },
  {
    title: "Sisa",
    key: "SisaMeterAkhir",
    align: "end",
    minWidth: "90px",
    width: "90px",
  },
  {
    title: "Status Bahan",
    key: "status_bahan",
    align: "center",
    minWidth: "130px",
    width: "130px",
  },
  { title: "Bahan", key: "Kode_bahan", minWidth: "100px", width: "100px" },
  { title: "Nama Bahan", key: "nama_Bahan", minWidth: "180px", width: "180px" },
];

// --- Fungsi Penentu Warna Baris ---
const getRowTextColor = (item: LhkCetakHeader) => {
  if (!item.Status || item.Status.toUpperCase() !== "POSTED") {
    return "text-error font-weight-medium";
  }
  return "";
};

const detailHeaders = [
  { title: "No", key: "urut", width: "50px" },
  { title: "Nomor SPK", key: "nomor_spk", minWidth: "150px" },
  { title: "Nama SPK", key: "nama_spk", minWidth: "250px" },
  { title: "Cetak 1", key: "cetak1", align: "end" },
  { title: "Cetak 2", key: "cetak2", align: "end" },
  { title: "Cetak 3", key: "cetak3", align: "end" },
  { title: "Cetak 4", key: "cetak4", align: "end" },
  { title: "Cetak 5", key: "cetak5", align: "end" },
  {
    title: "Total Cetak",
    key: "totalcetak",
    align: "end",
    class: "font-weight-bold",
  },
];

// --- Computed & Row Props ---
const isSingleSelected = computed(() => selected.value.length === 1);
const selectedRow = computed<LhkCetakItem | null>(() =>
  isSingleSelected.value ? (selected.value[0] as LhkCetakItem) : null,
);

const getRowProps = ({ item }: any) => {
  const itemKey = item?.Nomor;
  const isSelected =
    itemKey && selected.value.some((s: any) => s?.Nomor === itemKey);

  const classes: string[] = [];
  if (isSelected) classes.push("selected-row");
  if (Number(item?.Koreksi_Belum || 0) > 0) classes.push("row-koreksi");
  return { class: classes.join(" ") };
};

// --- Action Handlers ---
const handleNewEdit = (mode: "new" | "edit") => {
  if (mode === "new") {
    router.push({ name: "LhkCetakCreate" });
  } else if (mode === "edit" && selectedRow.value) {
    router.push({
      name: "LhkCetakEdit",
      params: { nomor: selectedRow.value.Nomor },
    });
  }
};

const handleEditClick = () => handleNewEdit("edit");

const handleRowClick = (_event: any, row: any) => {
  const item = row?.item ?? row;
  const isSelected = selected.value.some((s) => s.Nomor === item.Nomor);
  selected.value = isSelected ? [] : [item];
};

const safeFormatDate = (dateString: string | undefined): string => {
  if (!dateString) return "";
  try {
    const parsedDate = parseISO(dateString);
    if (isValid(parsedDate)) return format(parsedDate, "dd/MM/yyyy");
    return "";
  } catch (e) {
    return "";
  }
};

const formatMeter = (value: number) => {
  const num = Number(value);
  return Number.isNaN(num) ? "0.00" : num.toFixed(2);
};

const isLoadingDetails = (nomor: string) => loadingDetails.value.has(nomor);
const truncateString = (str: string, num: number) => {
  if (str?.length > num) return str.slice(0, num) + "...";
  return str;
};

const exportToExcel = async () => {
  loading.value.headers = true;
  try {
    for (const header of masterData.value) {
      if (
        !details.value[header.Nomor] ||
        details.value[header.Nomor].length === 0
      ) {
        try {
          const res = await api.get(`${API_BASE_URL}/details`, {
            params: { nomor: header.Nomor },
          });
          details.value[header.Nomor] = res.data?.details || res.data || [];
        } catch (e) {
          details.value[header.Nomor] = [];
        }
      }
    }

    const fileName = `Laporan_Detail_LHK_Cetak_${filters.startDate}_to_${filters.endDate}.xlsx`;

    const parseNum = (val: any): number => {
      if (val === null || val === undefined || val === "") return 0;
      const parsed = Number(val);
      return isNaN(parsed) ? 0 : parsed;
    };

    const styleHeaderMain = {
      fill: { fgColor: { rgb: "B3E5FC" } },
      font: { bold: true, color: { rgb: "000000" }, sz: 10 },
      alignment: { horizontal: "center", vertical: "center", wrapText: true },
      border: {
        top: { style: "thin", color: { rgb: "000000" } },
        bottom: { style: "thin", color: { rgb: "000000" } },
        left: { style: "thin", color: { rgb: "000000" } },
        right: { style: "thin", color: { rgb: "000000" } },
      },
    };

    const styleDataCell = {
      font: { sz: 10 },
      border: {
        top: { style: "thin", color: { rgb: "000000" } },
        bottom: { style: "thin", color: { rgb: "000000" } },
        left: { style: "thin", color: { rgb: "000000" } },
        right: { style: "thin", color: { rgb: "000000" } },
      },
      alignment: { vertical: "center" },
    };

    const styleDataCellCenter = {
      ...styleDataCell,
      alignment: { horizontal: "center", vertical: "center" },
    };

    const styleDataCellRight = {
      ...styleDataCell,
      alignment: { horizontal: "right", vertical: "center" },
    };

    const styleFooter = {
      ...styleDataCell,
      fill: { fgColor: { rgb: "F0F4F8" } },
      font: { bold: true, sz: 10 },
    };

    const formatTglManual = (dateStr: string) => {
      if (!dateStr) return "-";
      try {
        if (dateStr.includes("-")) {
          const parts = dateStr.split("T")[0].split("-");
          if (parts.length === 3) {
            return `${parts[2]}/${parts[1]}/${parts[0]}`;
          }
        }
        return safeFormatDate(dateStr) || dateStr;
      } catch {
        return dateStr;
      }
    };

    const worksheetData: any[] = [];
    worksheetData.push([
      {
        v: "LAPORAN HASIL KERJA CETAK MMT",
        s: { font: { bold: true, sz: 14 } },
      },
    ]);
    worksheetData.push([
      {
        v: `Periode : ${formatTglManual(filters.startDate)} s/d ${formatTglManual(filters.endDate)}`,
        s: { font: { sz: 10 } },
      },
    ]);
    worksheetData.push([]);

    const headers = [
      { v: "NOMOR LHK", s: styleHeaderMain },
      { v: "NOMOR SPK", s: styleHeaderMain },
      { v: "STATUS APPROVE", s: styleHeaderMain },
      { v: "STATUS", s: styleHeaderMain },
      { v: "SHIFT", s: styleHeaderMain },
      { v: "TANGGAL", s: styleHeaderMain },
      { v: "MESIN", s: styleHeaderMain },
      { v: "NAMA SPK / ORDER", s: styleHeaderMain },
      { v: "PANJANG", s: styleHeaderMain },
      { v: "LEBAR", s: styleHeaderMain },
      { v: "JML ORDER", s: styleHeaderMain },
      { v: "JML CETAK", s: styleHeaderMain },
      { v: "BAHAN AWAL", s: styleHeaderMain },
      { v: "SISA", s: styleHeaderMain },
      { v: "STATUS BAHAN", s: styleHeaderMain },
      { v: "KODE BAHAN", s: styleHeaderMain },
      { v: "NAMA BAHAN", s: styleHeaderMain },
      { v: "DETAIL NOMOR SPK", s: styleHeaderMain },
      { v: "DETAIL NAMA SPK", s: styleHeaderMain },
      { v: "CETAK 1", s: styleHeaderMain },
      { v: "CETAK 2", s: styleHeaderMain },
      { v: "CETAK 3", s: styleHeaderMain },
      { v: "CETAK 4", s: styleHeaderMain },
      { v: "CETAK 5", s: styleHeaderMain },
      { v: "TOTAL CETAK", s: styleHeaderMain },
    ];
    worksheetData.push(headers);

    let grandTotalJumlahOrderMaster = 0;
    let grandTotalCetakMaster = 0;
    let grandTotalDetailCetak = 0;
    const seenSpkExport = new Set<string>();

    masterData.value.forEach((header) => {
      const targetDetails = details.value[header.Nomor] || [];
      const tglHeader = header.Tanggal ? formatTglManual(header.Tanggal) : "-";
      const sisaMeter = parseNum(header.SisaMeterAkhir);

      let statusBahanText = "PAS";
      if (sisaMeter < 0) {
        statusBahanText = `SURPLUS ${Math.abs(sisaMeter).toFixed(1)}m`;
      } else if (sisaMeter > 0) {
        statusBahanText = `SISA ${sisaMeter.toFixed(1)}m`;
      }

      const statusHeader = header.Status || "DRAFT";

      const addJumlahOrderExport = () => {
        const spk = String(header.NomorSPK || "").trim().toUpperCase();
        if (spk && spk !== "-") {
          if (!seenSpkExport.has(spk)) {
            seenSpkExport.add(spk);
            grandTotalJumlahOrderMaster += parseNum(header.JumlahOrder);
          }
        } else {
          grandTotalJumlahOrderMaster += parseNum(header.JumlahOrder);
        }
      };

      if (targetDetails.length > 0) {
        targetDetails.forEach((dtl, index) => {
          const isFirstRow = index === 0;
          const totalCetakDetail = parseNum(dtl.totalcetak || dtl.TotalCetak);

          if (isFirstRow) {
            addJumlahOrderExport();
            grandTotalCetakMaster += parseNum(header.TotalCetak);
          }
          grandTotalDetailCetak += totalCetakDetail;

          worksheetData.push([
            { v: isFirstRow ? header.Nomor : "-", s: styleDataCellCenter },
            {
              v: isFirstRow ? header.NomorSPK || "-" : "-",
              s: styleDataCellCenter,
            },
            {
              v: isFirstRow ? header.StatusAcc || "BELUM ACC" : "-",
              s: styleDataCellCenter,
            },
            { v: isFirstRow ? statusHeader : "-", s: styleDataCellCenter },
            {
              v: isFirstRow ? header.Shift || "-" : "-",
              s: styleDataCellCenter,
            },
            { v: isFirstRow ? tglHeader : "-", s: styleDataCellCenter },
            {
              v: isFirstRow ? header.Mesin || "-" : "-",
              s: styleDataCellCenter,
            },
            { v: isFirstRow ? header.NamaOrder || "-" : "-", s: styleDataCell },
            isFirstRow
              ? {
                  v: parseNum(header.spk_panjang),
                  t: "n",
                  z: "#,##0.00",
                  s: styleDataCellRight,
                }
              : { v: "-", s: styleDataCellCenter },
            isFirstRow
              ? {
                  v: parseNum(header.spk_lebar),
                  t: "n",
                  z: "#,##0.00",
                  s: styleDataCellRight,
                }
              : { v: "-", s: styleDataCellCenter },
            isFirstRow
              ? {
                  v: parseNum(header.JumlahOrder),
                  t: "n",
                  z: "#,##0",
                  s: styleDataCellRight,
                }
              : { v: "-", s: styleDataCellCenter },
            isFirstRow
              ? {
                  v: parseNum(header.TotalCetak),
                  t: "n",
                  z: "#,##0.00",
                  s: styleDataCellRight,
                }
              : { v: "-", s: styleDataCellCenter },
            isFirstRow
              ? {
                  v: parseNum(header.PanjangBahanAwal),
                  t: "n",
                  z: "#,##0.00",
                  s: styleDataCellRight,
                }
              : { v: "-", s: styleDataCellCenter },
            isFirstRow
              ? { v: sisaMeter, t: "n", z: "#,##0.00", s: styleDataCellRight }
              : { v: "-", s: styleDataCellCenter },
            { v: isFirstRow ? statusBahanText : "-", s: styleDataCellCenter },
            {
              v: isFirstRow ? header.Kode_bahan || "-" : "-",
              s: styleDataCellCenter,
            },
            {
              v: isFirstRow ? header.nama_Bahan || "-" : "-",
              s: styleDataCell,
            },
            { v: dtl.nomor_spk || "-", s: styleDataCellCenter },
            { v: dtl.nama_spk || "-", s: styleDataCell },
            {
              v: parseNum(dtl.cetak1),
              t: "n",
              z: "#,##0",
              s: styleDataCellRight,
            },
            {
              v: parseNum(dtl.cetak2),
              t: "n",
              z: "#,##0",
              s: styleDataCellRight,
            },
            {
              v: parseNum(dtl.cetak3),
              t: "n",
              z: "#,##0",
              s: styleDataCellRight,
            },
            {
              v: parseNum(dtl.cetak4),
              t: "n",
              z: "#,##0",
              s: styleDataCellRight,
            },
            {
              v: parseNum(dtl.cetak5),
              t: "n",
              z: "#,##0",
              s: styleDataCellRight,
            },
            { v: totalCetakDetail, t: "n", z: "#,##0", s: styleDataCellRight },
          ]);
        });
      } else {
        addJumlahOrderExport();
        grandTotalCetakMaster += parseNum(header.TotalCetak);

        worksheetData.push([
          { v: header.Nomor, s: styleDataCellCenter },
          { v: header.NomorSPK || "-", s: styleDataCellCenter },
          { v: header.StatusAcc || "BELUM ACC", s: styleDataCellCenter },
          { v: statusHeader, s: styleDataCellCenter },
          { v: header.Shift || "-", s: styleDataCellCenter },
          { v: tglHeader, s: styleDataCellCenter },
          { v: header.Mesin || "-", s: styleDataCellCenter },
          { v: header.NamaOrder || "-", s: styleDataCell },
          {
            v: parseNum(header.spk_panjang),
            t: "n",
            z: "#,##0.00",
            s: styleDataCellRight,
          },
          {
            v: parseNum(header.spk_lebar),
            t: "n",
            z: "#,##0.00",
            s: styleDataCellRight,
          },
          {
            v: parseNum(header.JumlahOrder),
            t: "n",
            z: "#,##0",
            s: styleDataCellRight,
          },
          {
            v: parseNum(header.TotalCetak),
            t: "n",
            z: "#,##0.00",
            s: styleDataCellRight,
          },
          {
            v: parseNum(header.PanjangBahanAwal),
            t: "n",
            z: "#,##0.00",
            s: styleDataCellRight,
          },
          { v: sisaMeter, t: "n", z: "#,##0.00", s: styleDataCellRight },
          { v: statusBahanText, s: styleDataCellCenter },
          { v: header.Kode_bahan || "-", s: styleDataCellCenter },
          { v: header.nama_Bahan || "-", s: styleDataCell },
          { v: "-", s: styleDataCellCenter },
          { v: "Tidak ada data detail", s: styleDataCell },
          { v: 0, t: "n", z: "#,##0", s: styleDataCellRight },
          { v: 0, t: "n", z: "#,##0", s: styleDataCellRight },
          { v: 0, t: "n", z: "#,##0", s: styleDataCellRight },
          { v: 0, t: "n", z: "#,##0", s: styleDataCellRight },
          { v: 0, t: "n", z: "#,##0", s: styleDataCellRight },
          { v: 0, t: "n", z: "#,##0", s: styleDataCellRight },
        ]);
      }
    });

    const footerRow = [
      {
        v: "GRAND TOTAL",
        s: { ...styleFooter, alignment: { horizontal: "right" } },
      },
      ...Array(8).fill({ v: "", s: styleFooter }),
      {
        v: grandTotalJumlahOrderMaster,
        t: "n",
        z: "#,##0",
        s: { ...styleFooter, alignment: { horizontal: "right" } },
      },
      {
        v: grandTotalCetakMaster,
        t: "n",
        z: "#,##0.00",
        s: { ...styleFooter, alignment: { horizontal: "right" } },
      },
      ...Array(12).fill({ v: "", s: styleFooter }),
      {
        v: grandTotalDetailCetak,
        t: "n",
        z: "#,##0",
        s: { ...styleFooter, alignment: { horizontal: "right" } },
      },
    ];
    worksheetData.push(footerRow);

    const ws = XLSX.utils.aoa_to_sheet(worksheetData);
    ws["!merges"] = [
      { s: { r: 0, c: 0 }, e: { r: 0, c: 23 } },
      {
        s: { r: worksheetData.length - 1, c: 0 },
        e: { r: worksheetData.length - 1, c: 8 },
      },
    ];

    ws["!cols"] = [
      { wch: 22 },
      { wch: 10 },
      { wch: 8 },
      { wch: 12 },
      { wch: 10 },
      { wch: 15 },
      { wch: 25 },
      { wch: 10 },
      { wch: 10 },
      { wch: 12 },
      { wch: 12 },
      { wch: 12 },
      { wch: 10 },
      { wch: 15 },
      { wch: 12 },
      { wch: 18 },
      { wch: 15 },
      { wch: 25 },
      { wch: 10 },
      { wch: 10 },
      { wch: 10 },
      { wch: 10 },
      { wch: 10 },
      { wch: 12 },
    ];

    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "LHK_Cetak_MMT");
    XLSX.writeFile(wb, fileName);
    toast.success("Excel Berhasil Diunduh!");
  } catch (error) {
    console.error("Export Error:", error);
    toast.error("Gagal mengekspor data ke Excel.");
  } finally {
    loading.value.headers = false;
  }
};

const fetchMasterData = async () => {
  loading.value.headers = true;
  try {
    const params: any = {
      startDate: filters.startDate,
      endDate: filters.endDate,
      search: filters.search,
    };
    if (filters.mesin && filters.mesin.length > 0) {
      params.mesin = filters.mesin.join(",");
    }

    const response = await api.get<LhkCetakHeader[]>(API_BASE_URL, { params });
    masterData.value = response.data || [];
    selected.value = [];
    expanded.value = [];
  } catch (err) {
    toast.error("Gagal mengambil data LHK Cetak.");
  } finally {
    loading.value.headers = false;
  }
};

onMounted(() => fetchMasterData());

const loadDetails = async (newlyExpandedItems: LhkCetakItem[]) => {
  const itemToLoad = newlyExpandedItems?.find(
    (it) =>
      it && !details.value[it.Nomor] && !loadingDetails.value.has(it.Nomor),
  );
  if (!itemToLoad) return;

  loadingDetails.value.add(itemToLoad.Nomor);
  loading.value.details = true;

  try {
    const res = await api.get(`${API_BASE_URL}/details`, {
      params: { nomor: itemToLoad.Nomor },
    });
    details.value[itemToLoad.Nomor] = res.data?.details || res.data || [];
  } catch (err) {
    toast.error(`Gagal memuat detail untuk ${itemToLoad.Nomor}`);
    details.value[itemToLoad.Nomor] = [];
  } finally {
    loadingDetails.value.delete(itemToLoad.Nomor);
    loading.value.details = false;
  }
};

const handleDelete = async () => {
  if (!selectedRow.value) return;
  if (
    confirm(`Yakin ingin menghapus LHK Cetak nomor ${selectedRow.value.Nomor}?`)
  ) {
    try {
      // Backend menghapus header, detail, stok, dan menghitung ulang rantai roll dalam satu transaksi.
      const res = await kirimDenganAlasan((alasan) =>
        api.delete(`${API_BASE_URL}/${selectedRow.value.Nomor}`, {
          params: alasan ? { alasan } : undefined,
        }),
      );
      toast.success(`LHK ${selectedRow.value.Nomor} berhasil dihapus.`);
      if (res.data?.diubah > 0) {
        toast.info(
          `Ambil bahan dan sisa ${res.data.diubah} LHK pada roll ini digeser otomatis mengikuti urutan pembuatan LHK.`,
          { timeout: 12000 },
        );
      }
      for (const p of res.data?.peringatan || []) toast.warning(p, { timeout: 15000 });
      await fetchMasterData();
    } catch (error) {
      toast.error("Gagal menghapus data.");
    }
  }
};

const handlePrint = () => {
  if (!selectedRow.value) return;
  alert(`TODO: Mencetak LHK Cetak ${selectedRow.value.Nomor}`);
};

// --- Watcher yang sudah diperbaiki agar otomatis reaktif saat filter tanggal/pencarian berubah ---
watch(
  [
    () => filters.startDate,
    () => filters.endDate,
    () => filters.search,
    () => filters.mesin,
  ],
  () => {
    fetchMasterData();
  },
  { deep: true },
);
</script>

<style scoped>
:deep(tr.row-koreksi > td) {
  background: #fff3e0 !important;
}
.text-success {
  color: #4caf50 !important;
}
.text-orange {
  color: #fb8c00 !important;
}
.text-grey {
  color: #757575 !important;
}
:deep(.detail-container),
.detail-container {
  display: flex !important;
  justify-content: flex-start !important;
  align-items: flex-start !important;
  padding: 6px 0 !important;
  background-color: transparent !important;
  border-top: none !important;
  width: 100% !important;
}
:deep(.detail-table-wrapper),
.detail-table-wrapper {
  padding: 0 !important;
  width: auto !important;
  max-width: 100% !important;
  overflow-x: auto !important;
  margin-left: 0 !important;
  margin-right: auto !important;
}
:deep(.detail-table),
.detail-table {
  background-color: white !important;
  font-size: 0.8rem !important;
  width: auto !important;
  min-width: 780px !important;
}
.total-bold {
  font-weight: 700;
  color: #1976d2;
}
.color-indicator {
  width: 10px;
  height: 10px;
  display: inline-block;
}
.bg-error {
  background-color: #ff5252 !important;
}
.bg-black {
  background-color: #000000 !important;
}
.text-error {
  color: #ff5252 !important;
}

:deep(.selected-row),
:deep(.v-data-table__tr.selected-row),
:deep(.v-data-table__tr.selected-row > td) {
  background-color: #d8efff !important;
}

:deep(.v-data-table__tr.selected-row:hover > td) {
  background-color: #c0e4ff !important;
}
</style>
