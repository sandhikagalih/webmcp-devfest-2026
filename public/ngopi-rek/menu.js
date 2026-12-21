// Menu "Ngopi Rek!" — dipakai bareng oleh website (WebMCP) dan MCP server.
// Satu sumber data, dua "rumah" tool. Itu inti demo ini.

export const MENU = {
  minuman: {
    kopi_susu: { label: "Kopi Susu", harga: 18000 },
    americano: { label: "Americano", harga: 15000 },
    cafe_latte: { label: "Cafe Latte", harga: 20000 },
    matcha_latte: { label: "Matcha Latte", harga: 22000 },
  },
  ukuran: {
    kecil: { label: "Kecil", harga: -3000 },
    sedang: { label: "Sedang", harga: 0 },
    besar: { label: "Besar", harga: 5000 },
  },
  susu: {
    full_cream: { label: "Susu full cream", harga: 0 },
    oat: { label: "Oat milk", harga: 5000 },
    tanpa_susu: { label: "Tanpa susu", harga: 0 },
  },
  pemanis: {
    gula_aren: { label: "Gula aren", harga: 0 },
    gula_pasir: { label: "Gula pasir", harga: 0 },
    madu: { label: "Madu", harga: 3000 },
    tanpa: { label: "Tanpa pemanis", harga: 0 },
  },
  level_gula: {
    less: { label: "Less sugar" },
    normal: { label: "Normal" },
    extra: { label: "Extra manis" },
  },
  es: {
    panas: { label: "Panas" },
    less_ice: { label: "Less ice" },
    normal: { label: "Es normal" },
    extra_ice: { label: "Extra ice" },
  },
  topping: {
    boba: { label: "Boba", harga: 4000 },
    cincau: { label: "Cincau", harga: 3000 },
    cheese_foam: { label: "Cheese foam", harga: 6000 },
    whipped_cream: { label: "Whipped cream", harga: 4000 },
  },
  harga_extra_shot: 5000,
};

export const RESEP_AWAL = {
  minuman: null,
  ukuran: "sedang",
  shot: 1,
  susu: "full_cream",
  pemanis: "gula_aren",
  level_gula: "normal",
  es: "normal",
  topping: [],
};

// Gabungkan resep lama dengan perubahan baru, lalu bersihkan nilai yang tidak valid.
export function gabungResep(lama, baru = {}) {
  const r = { ...lama, ...buangKosong(baru) };
  for (const kunci of ["minuman", "ukuran", "susu", "pemanis", "level_gula", "es"]) {
    if (r[kunci] != null && !MENU[kunci][r[kunci]]) {
      throw new Error(`Pilihan ${kunci} "${r[kunci]}" tidak ada di menu. Pilihan: ${Object.keys(MENU[kunci]).join(", ")}`);
    }
  }
  r.topping = [...new Set(r.topping || [])];
  for (const t of r.topping) {
    if (!MENU.topping[t]) throw new Error(`Topping "${t}" tidak ada. Pilihan: ${Object.keys(MENU.topping).join(", ")}`);
  }
  r.shot = Math.min(3, Math.max(1, Number(r.shot) || 1));
  if (r.minuman === "americano") r.susu = "tanpa_susu";
  if (r.minuman === "matcha_latte") r.shot = 1;
  return r;
}

export function hitungHarga(r) {
  if (!r.minuman) return 0;
  let total = MENU.minuman[r.minuman].harga + MENU.ukuran[r.ukuran].harga;
  total += MENU.susu[r.susu].harga + MENU.pemanis[r.pemanis].harga;
  total += (r.shot - 1) * MENU.harga_extra_shot;
  total += r.topping.reduce((s, t) => s + MENU.topping[t].harga, 0);
  return total;
}

export function ringkasResep(r) {
  if (!r.minuman) return "Gelas masih kosong";
  const bagian = [
    `${MENU.minuman[r.minuman].label} (${MENU.ukuran[r.ukuran].label})`,
    r.minuman !== "matcha_latte" && r.shot > 1 ? `${r.shot} shot` : null,
    r.susu !== "tanpa_susu" ? MENU.susu[r.susu].label : null,
    r.pemanis === "tanpa" ? "tanpa pemanis" : `${MENU.pemanis[r.pemanis].label} ${MENU.level_gula[r.level_gula].label.toLowerCase()}`,
    MENU.es[r.es].label.toLowerCase(),
    r.topping.length ? `+ ${r.topping.map((t) => MENU.topping[t].label).join(", ")}` : null,
  ];
  return bagian.filter(Boolean).join(", ");
}

export const rupiah = (n) => "Rp" + n.toLocaleString("id-ID");

function buangKosong(obj) {
  return Object.fromEntries(Object.entries(obj).filter(([, v]) => v !== undefined && v !== null && v !== ""));
}
