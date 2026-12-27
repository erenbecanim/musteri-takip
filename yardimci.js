// Ekrandan bağımsız saf işlevler (test/ klasöründe denenir)

// Sıra aynı zamanda önem sırasıdır. renk: yesil = dönülecek, gri = uğraşılmayacak
export const DURUMLAR = {
  alacak: { ad: 'Alacak', renk: 'yesil' },
  alabilir: { ad: 'Alabilir', renk: 'yesil' },
  aranacak: { ad: 'Aranacak', renk: 'yesil' },
  yazilacak: { ad: 'Mesaj yazılacak', renk: 'yesil' },
  acmadi: { ad: 'Açmadı', renk: 'yesil' },
  sonra: { ad: 'Sonra ara', renk: 'yesil' },
  aldi: { ad: 'Aldı', renk: 'yesil' },
  fiyat_sordu: { ad: 'Fiyat sordu', renk: 'gri' },
  reddetti: { ad: 'Reddetti', renk: 'gri' },
  ilgisiz: { ad: 'Müşteri değil', renk: 'gri' },
};
const SIRA = Object.keys(DURUMLAR);

const iki = (n) => String(n).padStart(2, '0');
export const gunYaz = (d) => `${d.getFullYear()}-${iki(d.getMonth() + 1)}-${iki(d.getDate())}`;
export const gunSonra = (n, b = new Date()) => gunYaz(new Date(b.getFullYear(), b.getMonth(), b.getDate() + n));
export function gunFarki(tarih, b = new Date()) {
  const [y, a, g] = tarih.split('-').map(Number);
  return Math.round((Date.UTC(y, a - 1, g) - Date.UTC(b.getFullYear(), b.getMonth(), b.getDate())) / 864e5);
}

// "3 hafta sonra ara", "Yarın ara", günü gelince "Bugün ara"
export function durumYaz(m, b = new Date()) {
  if (m.durum !== 'sonra' || !m.ara_tarih) return DURUMLAR[m.durum].ad;
  const f = gunFarki(m.ara_tarih, b);
  if (f < 0) return 'Günü geçti, ara';
  if (f === 0) return 'Bugün ara';
  if (f === 1) return 'Yarın ara';
  return f >= 7 ? `${Math.round(f / 7)} hafta sonra ara` : `${f} gün sonra ara`;
}
// Yenile butonunun hâli. sure: istekten bu yana geçen dakika.
export function yenilemeHali(y, b = new Date()) {
  if (!y) return null;
  const t = (x) => (x ? new Date(x).getTime() : 0);
  const saat = (x) => {
    const z = new Date(x), s = `${iki(z.getHours())}.${iki(z.getMinutes())}`;
    return gunYaz(z) === gunYaz(b) ? s : `${z.toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' })} ${s}`;
  };
  if (t(y.istendi) > t(y.bitti)) {
    const sure = (b - t(y.istendi)) / 6e4, basladi = t(y.basladi) >= t(y.istendi);
    if (!basladi && sure > 1) return { mesgul: false, metin: 'Mac yanıt vermedi. Mac açık ve internete bağlı olmalı.' };
    if (sure > 25) return { mesgul: false, metin: 'Yenileme yarım kaldı, tekrar deneyin.' };
    return { mesgul: true, metin: basladi ? 'Instagram okunuyor' : 'Yenileme istendi' };
  }
  return { mesgul: false, metin: y.bitti ? `Son yenileme ${saat(y.bitti)}${y.sonuc ? ', ' + y.sonuc : ''}` : '' };
}
export const etiketYaz = (m, b) => [durumYaz(m, b), ...m.etiketler];
export const renk = (m) => DURUMLAR[m.durum].renk;

// Yeşiller üstte. Günü gelen "sonra ara" aranacakların arasına çıkar; numune isteyen kendi grubunda öne geçer.
export function sirala(liste, b = new Date()) {
  const puan = (m) => {
    const geldi = m.durum === 'sonra' && m.ara_tarih && gunFarki(m.ara_tarih, b) <= 0;
    return SIRA.indexOf(geldi ? 'aranacak' : m.durum) * 10 + (m.etiketler.includes('numune') ? 0 : 1);
  };
  const zaman = (m) => m.son_mesaj || m.olusturma || '';
  return liste.filter((m) => !m.silindi).sort((x, y) => puan(x) - puan(y)
    || (x.durum === 'sonra' && y.durum === 'sonra' ? (x.ara_tarih || '9').localeCompare(y.ara_tarih || '9') : 0)
    || new Date(zaman(y)) - new Date(zaman(x)));
}

// 0532 123 45 67, +90 532…, 90532…, 532… → +905321234567. Yabancı numarada yalnızca + ve rakamlar kalır.
export function telefonDuzelt(ham) {
  const s = String(ham ?? '').trim();
  let r = s.replace(/\D/g, '');
  if (!r) return '';
  if (s.startsWith('+') && !r.startsWith('90')) return '+' + r;
  if (r.startsWith('00')) { r = r.slice(2); if (!r.startsWith('90')) return '+' + r; }
  if (r.length === 12 && r.startsWith('90')) r = r.slice(2);
  else if (r.length === 11 && r.startsWith('0')) r = r.slice(1);
  return r.length === 10 ? '+90' + r : r;
}
export function telefonGoster(t) {
  const m = /^\+90(\d{3})(\d{3})(\d{2})(\d{2})$/.exec(t || '');
  return m ? `0${m[1]} ${m[2]} ${m[3]} ${m[4]}` : t || '';
}
export function instagramDuzelt(ham) {
  return String(ham ?? '').trim()
    .replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, '').replace(/[/?#].*$/, '')
    .replace(/^@/, '').replace(/[^\w.]/g, '').toLowerCase();
}
export const isim = (m) => m.instagram || m.ad || telefonGoster(m.telefon) || 'İsimsiz';

export const kucult = (s) => String(s ?? '').normalize('NFKC').toLocaleLowerCase('tr')
  .replace(/ı/g, 'i').normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export function aramayaUyar(m, sorgu) {
  const s = kucult(sorgu).trim().replace(/^@/, '');
  if (!s) return true;
  const metin = kucult([m.instagram, m.ad, ...etiketYaz(m), m.ozet, m.notlar].join(' '));
  if (s.split(/[\s/]+/).filter(Boolean).every((k) => metin.includes(k))) return true;
  const rakam = s.replace(/\D/g, '').replace(/^0/, '');
  return rakam.length >= 3 && /^[\d\s+().-]+$/.test(s) && m.telefon.replace(/\D/g, '').includes(rakam);
}

export const etiketAyir = (s) => [...new Set(String(s ?? '').split(/[/,]/).map((x) => x.trim().slice(0, 40)).filter(Boolean))].slice(0, 12);

// "20 adet" ya da "10-15 adet" etiketi; aralıkta küçük sayı alınır
const ADET = /^(\d[\d.]*)(?:\s*-\s*\d[\d.]*)?\s*adet$/;
export function adet(m) {
  for (const e of m.etiketler) { const x = ADET.exec(e); if (x) return Number(x[1].replace(/\./g, '')); }
  return 0;
}
export const adetYaz = (m, n) => [...(n ? [`${n} adet`] : []), ...m.etiketler.filter((e) => !ADET.test(e))];
export function sayim(liste) {
  const l = liste.filter((m) => !m.silindi);
  return {
    kisi: l.length, alacak: l.filter((m) => m.durum === 'alacak').length,
    siparis: l.filter((m) => m.durum === 'aldi').reduce((t, m) => t + adet(m), 0),
  };
}

// Dosyadan aktarma: yalnızca bilinen alanlar, denetlenerek alınır.
export function kayitTemizle(h) {
  const y = (v, n) => (typeof v === 'string' ? v.trim().slice(0, n) : '');
  const m = {
    instagram: instagramDuzelt(y(h?.instagram, 60)), ad: y(h?.ad, 200), telefon: telefonDuzelt(y(h?.telefon, 30)),
    durum: Object.hasOwn(DURUMLAR, h?.durum ?? '') ? h.durum : 'fiyat_sordu',
    ara_tarih: /^\d{4}-\d\d-\d\d$/.test(h?.ara_tarih ?? '') ? h.ara_tarih : null,
    etiketler: Array.isArray(h?.etiketler) ? etiketAyir(h.etiketler.filter((e) => typeof e === 'string').join('/')) : [],
    ozet: y(h?.ozet, 8000), notlar: y(h?.notlar, 8000),
    sohbet_id: y(h?.sohbet_id, 60) || null, sohbet_izi: y(h?.sohbet_izi, 200),
    son_mesaj: Number.isNaN(Date.parse(h?.son_mesaj ?? '')) ? null : new Date(h.son_mesaj).toISOString(),
  };
  return m.instagram || m.ad || m.telefon ? m : null;
}

// Excel'in formül sanmaması için =,+,-,@ ile başlayan metnin önüne ' konur.
export function csv(satirlar) {
  const h = (v) => {
    let s = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
    return `"${s.replace(/"/g, '""')}"`;
  };
  return '\ufeff' + satirlar.map((r) => r.map(h).join(';')).join('\r\n');
}
