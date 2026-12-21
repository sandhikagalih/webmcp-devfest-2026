// Menu "Jinggo, Bli!" — dipakai bareng oleh website (WebMCP) dan MCP server.
// Satu sumber data, dua "rumah" tool. Itu inti demo ini.
// Harga hanya contoh untuk demo, bukan harga pasar.

export const MENU = {
  paket: {
    jinggo_ayam: { label: "Jinggo Ayam", harga: 10000, isi: ["ayam_suwir", "mi_goreng", "serundeng"] },
    jinggo_telur: { label: "Jinggo Telur", harga: 9000, isi: ["telur_dadar", "mi_goreng", "tempe_orek"] },
    jinggo_komplit: {
      label: "Jinggo Komplit",
      harga: 15000,
      isi: ["ayam_suwir", "mi_goreng", "telur_dadar", "tempe_orek", "serundeng", "sate_lilit"],
    },
    jinggo_tanpa_daging: {
      label: "Jinggo Tanpa Daging",
      harga: 8000,
      isi: ["tempe_orek", "mi_goreng", "serundeng", "telur_dadar"],
      tanpa_daging: true,
    },
  },
  porsi_nasi: {
    setengah: { label: "Setengah", harga: -1000 },
    biasa: { label: "Biasa", harga: 0 },
    double: { label: "Double", harga: 3000 },
  },
  sambal: {
    sambal_merah: { label: "Sambal merah", harga: 0 },
    sambal_matah: { label: "Sambal matah", harga: 2000 },
    tanpa: { label: "Tanpa sambal", harga: 0 },
  },
  level_pedas: { min: 0, max: 5, keterangan: "0 = tidak pedas, 5 = pedas banget (jumlah cabai rawit)" },
  lauk: {
    ayam_suwir: { label: "Ayam suwir", daging: true },
    mi_goreng: { label: "Mi goreng" },
    telur_dadar: { label: "Telur dadar iris" },
    tempe_orek: { label: "Tempe orek" },
    serundeng: { label: "Serundeng" },
    sate_lilit: { label: "Sate lilit ikan", daging: true },
  },
  tambahan: {
    sate_lilit: { label: "Sate lilit ikan", harga: 5000, lauk: "sate_lilit", daging: true },
    extra_ayam: { label: "Extra ayam suwir", harga: 4000, lauk: "ayam_suwir", daging: true, extra: true },
    extra_telur: { label: "Extra telur dadar", harga: 3000, lauk: "telur_dadar", extra: true },
    kerupuk: { label: "Kerupuk", harga: 2000, lauk: "kerupuk" },
    kacang: { label: "Kacang goreng", harga: 2000, lauk: "kacang" },
  },
  penyajian: {
    dibungkus: { label: "Dibungkus daun" },
    makan_di_sini: { label: "Makan di sini" },
  },
};

export const RESEP_AWAL = {
  paket: null,
  porsi_nasi: "biasa",
  sambal: "sambal_merah",
  level_pedas: 2,
  tanpa: [],
  tambahan: [],
  penyajian: "dibungkus",
};

const PILIHAN_TUNGGAL = ["paket", "porsi_nasi", "sambal", "penyajian"];
const daftar = (kunci) => Object.keys(MENU[kunci]).join(", ");

// Gabungkan resep lama dengan perubahan baru, lalu periksa aturan menu.
// Melempar Error dengan pesan yang jelas kalau pesanan tidak masuk akal: pesan ini dibaca agent juga.
export function gabungResep(lama, baru = {}) {
  const r = { ...lama, ...buangKosong(baru) };
  for (const kunci of PILIHAN_TUNGGAL) {
    if (r[kunci] != null && !MENU[kunci][r[kunci]]) {
      throw new Error(`Pilihan ${kunci} "${r[kunci]}" tidak ada di menu. Pilihan: ${daftar(kunci)}`);
    }
  }
  r.tanpa = [...new Set(r.tanpa || [])];
  for (const l of r.tanpa) {
    if (!MENU.lauk[l]) throw new Error(`Lauk "${l}" tidak ada. Pilihan untuk tanpa: ${daftar("lauk")}`);
  }
  r.tambahan = [...new Set(r.tambahan || [])];
  for (const t of r.tambahan) {
    if (!MENU.tambahan[t]) throw new Error(`Tambahan "${t}" tidak ada. Pilihan: ${daftar("tambahan")}`);
  }

  // level pedas 0-5; tanpa sambal berarti tidak pedas
  r.level_pedas = Math.min(MENU.level_pedas.max, Math.max(MENU.level_pedas.min, Math.round(Number(r.level_pedas) || 0)));
  if (r.sambal === "tanpa") r.level_pedas = 0;
  else if (lama.sambal === "tanpa" && baru.level_pedas == null && r.level_pedas === 0) r.level_pedas = 2;

  const paket = r.paket ? MENU.paket[r.paket] : null;
  if (paket) {
    // aturan 1: paket tanpa daging tidak bisa ditambah lauk daging
    const daging = r.tambahan.filter((t) => MENU.tambahan[t].daging);
    if (paket.tanpa_daging && daging.length) {
      const nama = daging.map((t) => MENU.tambahan[t].label).join(", ");
      throw new Error(`${paket.label} tidak bisa ditambah ${nama}. Pilih paket lain, atau hapus tambahan itu.`);
    }
    // sate lilit sudah ada di paket komplit, jadi tambahan sate tidak perlu
    if (paket.isi.includes("sate_lilit")) r.tambahan = r.tambahan.filter((t) => t !== "sate_lilit");
  }
  // aturan 2: lauk yang di-"tanpa" tidak bisa sekaligus ditambah
  const bentrok = r.tambahan.filter((t) => r.tanpa.includes(MENU.tambahan[t].lauk));
  if (bentrok.length) {
    const nama = bentrok.map((t) => MENU.tambahan[t].label).join(", ");
    throw new Error(`Tidak bisa "tanpa" sekaligus menambah ${nama}. Pilih salah satu.`);
  }
  return r;
}

export function hitungHarga(r) {
  if (!r.paket) return 0;
  let total = MENU.paket[r.paket].harga + MENU.porsi_nasi[r.porsi_nasi].harga + MENU.sambal[r.sambal].harga;
  total += r.tambahan.reduce((s, t) => s + MENU.tambahan[t].harga, 0);
  return total;
}

/** Lauk yang benar-benar ada di atas daun: isi paket - tanpa + tambahan. */
export function laukDiDaun(r) {
  if (!r.paket) return { lauk: [], dobel: [] };
  const lauk = MENU.paket[r.paket].isi.filter((l) => !r.tanpa.includes(l));
  const dobel = [];
  for (const t of r.tambahan) {
    const id = MENU.tambahan[t].lauk;
    if (lauk.includes(id)) {
      if (MENU.tambahan[t].extra) dobel.push(id);
    } else lauk.push(id);
  }
  return { lauk, dobel };
}

export function ringkasResep(r) {
  if (!r.paket) return "Daun masih kosong";
  const paket = MENU.paket[r.paket];
  const dibuang = paket.isi.filter((l) => r.tanpa.includes(l)).map((l) => MENU.lauk[l].label.toLowerCase());
  const bagian = [
    `${paket.label} (nasi ${MENU.porsi_nasi[r.porsi_nasi].label.toLowerCase()})`,
    dibuang.length ? `tanpa ${dibuang.join(", ")}` : null,
    r.sambal === "tanpa" ? "tanpa sambal" : `${MENU.sambal[r.sambal].label.toLowerCase()} level ${r.level_pedas}`,
    r.tambahan.length ? `+ ${r.tambahan.map((t) => MENU.tambahan[t].label).join(", ")}` : null,
    MENU.penyajian[r.penyajian].label.toLowerCase(),
  ];
  return bagian.filter(Boolean).join(", ");
}

export const rupiah = (n) => (n < 0 ? "-" : "") + "Rp" + Math.abs(n).toLocaleString("id-ID");

function buangKosong(obj) {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== ""));
}
