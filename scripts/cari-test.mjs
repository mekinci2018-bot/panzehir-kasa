// lib/cari.ts birim kontrolleri. Çalıştır: node scripts/cari-test.mjs
// TypeScript dosyası, projedeki typescript paketiyle bellekte JS'e çevrilip yüklenir.
import { readFileSync, writeFileSync, mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import assert from "node:assert/strict";
import ts from "typescript";

const kok = join(dirname(fileURLToPath(import.meta.url)), "..");
const kaynak = readFileSync(join(kok, "lib", "cari.ts"), "utf8");
const js = ts.transpileModule(kaynak, { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
const dosya = join(mkdtempSync(join(tmpdir(), "cari-")), "cari.mjs");
writeFileSync(dosya, js);
const c = await import(pathToFileURL(dosya).href);

let no = 0;
const fis = (taslak) => ({ id: `f${++no}`, no, createdAt: no, ...taslak });
let gecen = 0;
const test = (ad, fn) => {
  fn();
  gecen++;
  console.log("✓", ad);
};

test("satış + kısmi tahsilat: B bakiye, hesaba giriş", () => {
  const f = [
    fis(c.satisFisi({ tarih: "2027-01-03", cariId: "EG", tutar: 14500, siparisId: "s1" })),
    fis(c.tahsilatFisi({ tarih: "2027-01-05", cariId: "EG", tutar: 10000, hesapId: "kuveyt" })),
  ];
  assert.equal(c.cariBakiyesi(f, "EG"), 4500);
  assert.equal(c.hesapBakiyesi(f, "kuveyt"), 10000);
  assert.equal(c.cariFifo(f, "EG").get("s1").durum, "kismi");
  assert.equal(c.cariFifo(f, "EG").get("s1").kalan, 4500);
});

test("fazla ödeme: bakiye A'ya döner, yeni satışla kapanır (avans kavramı yok)", () => {
  const f = [
    fis(c.tahsilatFisi({ tarih: "2027-01-02", cariId: "3E", tutar: 5000, hesapId: "nakit" })),
    fis(c.satisFisi({ tarih: "2027-01-04", cariId: "3E", tutar: 3000, siparisId: "s9" })),
  ];
  assert.equal(c.cariBakiyesi(f, "3E", "2027-01-03"), -5000);
  assert.equal(c.cariBakiyesi(f, "3E"), -2000);
  assert.equal(c.cariFifo(f, "3E").get("s9").durum, "odendi");
});

test("FIFO: eskiden yeniye, açılış borcu önce kapanır", () => {
  const f = [
    fis(c.acilisCariFisi({ tarih: "2026-12-31", cariId: "A", bakiye: 18000 })),
    fis(c.satisFisi({ tarih: "2027-01-03", cariId: "A", tutar: 14500, siparisId: "nur" })),
    fis(c.satisFisi({ tarih: "2027-01-09", cariId: "A", tutar: 12000, siparisId: "mega" })),
    fis(c.tahsilatFisi({ tarih: "2027-01-10", cariId: "A", tutar: 30000, hesapId: "nakit" })),
  ];
  const d = c.cariFifo(f, "A");
  assert.equal(d.get("nur").durum, "kismi");
  assert.equal(d.get("nur").kalan, 2500);
  assert.equal(d.get("mega").durum, "acik");
  assert.equal(c.cariBakiyesi(f, "A"), 14500);
});

test("alış + ödeme: tedarikçi A, hesaptan çıkış", () => {
  const f = [
    fis(c.alisFisi({ tarih: "2027-01-02", cariId: "ODAK", tutar: 27000 })),
    fis(c.odemeFisi({ tarih: "2027-01-05", cariId: "ODAK", tutar: 20000, hesapId: "pos" })),
  ];
  assert.equal(c.cariBakiyesi(f, "ODAK"), -7000);
  assert.equal(c.hesapBakiyesi(f, "pos"), -20000);
});

test("gider peşin: kalemin bakiyesi 0, kasa düşer", () => {
  const f = [fis(c.giderFisi({ tarih: "2027-01-02", cariId: "YAKIT", tutar: 3000, hesapId: "nakit" }))];
  assert.equal(c.cariBakiyesi(f, "YAKIT"), 0);
  assert.equal(c.hesapBakiyesi(f, "nakit"), -3000);
});

test("personel ödemesi: yalnızca kasa düşer, personel bakiyesi tutulmaz", () => {
  const f = [fis(c.personelOdemeFisi({ tarih: "2027-01-02", personelId: "ERCAN", tutar: 6000, hesapId: "nakit" }))];
  assert.equal(c.cariBakiyesi(f, "ERCAN"), 0);
  assert.equal(c.hesapBakiyesi(f, "nakit"), -6000);
  assert.equal(c.fisHatasi(f[0]), null);
});

test("virman: toplam değişmez, iki hesap", () => {
  const f = [
    fis(c.acilisHesapFisi({ tarih: "2026-12-31", hesapId: "halk", bakiye: 50000 })),
    fis(c.virmanFisi({ tarih: "2027-01-02", kaynakHesapId: "halk", hedefHesapId: "kuveyt", tutar: 20000 })),
  ];
  assert.equal(c.hesapBakiyesi(f, "halk"), 30000);
  assert.equal(c.hesapBakiyesi(f, "kuveyt"), 20000);
});

test("mahsup: ödeyene A, alana B, kasa yok; iptali ikisini de geri alır", () => {
  const m = fis(c.mahsupFisi({ tarih: "2027-01-02", odeyenCariId: "EG", alanCariId: "SDS", tutar: 5000 }));
  assert.equal(c.cariBakiyesi([m], "EG"), -5000);
  assert.equal(c.cariBakiyesi([m], "SDS"), 5000);
  const iptaller = c.mahsupIptalFisleri(m, 100, "2027-01-03").map((x, i) => ({ id: `i${i}`, ...x }));
  const hepsi = [m, ...iptaller];
  assert.equal(c.cariBakiyesi(hepsi, "EG"), 0);
  assert.equal(c.cariBakiyesi(hepsi, "SDS"), 0);
});

test("iptal fişi: cari ve hesap etkisi sıfırlanır, iptal edilen satış FIFO'dan düşer", () => {
  const s = fis(c.satisFisi({ tarih: "2027-01-03", cariId: "X", tutar: 1000, siparisId: "sx" }));
  const t = fis(c.tahsilatFisi({ tarih: "2027-01-04", cariId: "X", tutar: 400, hesapId: "nakit" }));
  const ti = { id: "ti", ...c.iptalFisi(t, 50, "2027-01-05") };
  assert.equal(c.cariBakiyesi([s, t, ti], "X"), 1000);
  assert.equal(c.hesapBakiyesi([s, t, ti], "nakit"), 0);
  const si = { id: "si", ...c.iptalFisi(s, 51, "2027-01-06") };
  const hepsi = [{ ...s, iptalEdildi: true }, t, ti, si];
  assert.equal(c.cariBakiyesi(hepsi, "X"), 0);
  assert.equal(c.cariFifo(hepsi, "X").has("sx"), false);
});

test("virman iptali: iki hesap da eski haline döner", () => {
  const v = fis(c.virmanFisi({ tarih: "2027-01-02", kaynakHesapId: "halk", hedefHesapId: "kuveyt", tutar: 700 }));
  const vi = { id: "vi", ...c.iptalFisi(v, 60, "2027-01-03") };
  assert.equal(c.hesapBakiyesi([v, vi], "halk"), 0);
  assert.equal(c.hesapBakiyesi([v, vi], "kuveyt"), 0);
});

test("açılış: B ve A yönü, ekstre yürüyen bakiye", () => {
  const f = [
    fis(c.acilisCariFisi({ tarih: "2026-12-31", cariId: "K", bakiye: -750 })),
    fis(c.satisFisi({ tarih: "2027-01-02", cariId: "K", tutar: 1000 })),
  ];
  const e = c.cariEkstresi(f, "K");
  assert.deepEqual(e.map((x) => x.bakiye), [-750, 250]);
});

test("doğrulama: eksik alanlar yakalanır", () => {
  assert.ok(c.fisHatasi({ tarih: "2027-01-01", tur: "tahsilat", aciklama: "", borc: 0, alacak: 100 }));
  assert.ok(c.fisHatasi({ tarih: "2027-01-01", tur: "virman", aciklama: "", borc: 0, alacak: 0, hesapId: "a", hesapYonu: "cikis", hesapTutari: 5, karsiHesapId: "a" }));
  assert.equal(c.fisHatasi(c.odemeFisi({ tarih: "2027-01-01", cariId: "a", tutar: 5, hesapId: "h" })), null);
});

console.log(`\n${gecen} kontrol geçti.`);
