import { veri, sunucuVar } from './veri.js';
import {
  DURUMLAR, gunYaz, gunSonra, durumYaz, renk, sirala, telefonDuzelt, telefonGoster, instagramDuzelt,
  yenilemeHali, isim, aramayaUyar, etiketAyir, adet, adetYaz, sayim, kayitTemizle, csv,
} from './yardimci.js';

const $ = (id) => document.getElementById(id);
const k = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const d = { musteriler: new Map(), sorgu: '', acik: null, bagli: false, yenileme: null };
const liste = () => [...d.musteriler.values()].filter((m) => !m.silindi);

// ---------- Bildirim ve hata ----------
let sayac;
function bildir(metin, dugme, islev) {
  clearTimeout(sayac);
  $('bildirim').textContent = metin;
  if (dugme) {
    const b = document.createElement('button');
    b.textContent = dugme;
    b.onclick = () => { $('bildirim').textContent = ''; islev(); };
    $('bildirim').append(b);
  }
  sayac = setTimeout(() => { $('bildirim').textContent = ''; }, dugme ? 8000 : 3500);
}
function hataMetni(h) {
  const m = String(h?.message || h);
  if (/failed to fetch|networkerror|load failed/i.test(m) || !navigator.onLine) return 'İnternet bağlantısı yok. Kaydedilmedi, bağlanınca tekrar deneyin.';
  if (/invalid login/i.test(m)) return 'Şifre yanlış.';
  if (/jwt|row-level security|permission denied/i.test(m)) return 'Oturum kapanmış ya da yetki yok. Çıkıp tekrar girin.';
  return 'İşlem yapılamadı: ' + m;
}

// ---------- Liste ----------
function satir(m, no) {
  const etiket = [`<b>${k(durumYaz(m))}</b>`, ...m.etiketler.map(k)].join('<i>/</i>');
  return `<li class="${renk(m)}" id="m-${k(m.id)}">
    <button class="satir" data-ac="${k(m.id)}" aria-expanded="${d.acik === m.id}">
      <span class="no">${no}</span><span class="isim">${k(isim(m))}${m.yeni_mesaj ? '<em>yeni mesaj</em>' : ''}</span><span class="etiket">${etiket}</span>
    </button>${d.acik === m.id ? kart(m) : ''}</li>`;
}
function kart(m) {
  const wa = m.telefon.replace(/\D/g, '');
  const durumlar = Object.entries(DURUMLAR).map(([a, x]) => (a === 'sonra'
    ? [['1', 'Yarın ara'], ['7', '1 hafta sonra'], ['21', '3 hafta sonra']].map(([g, ad]) => `<button data-sonra="${g}" class="yesil" aria-pressed="${m.durum === 'sonra' && m.ara_tarih === gunSonra(Number(g))}">${ad}</button>`).join('')
    : `<button data-durum="${a}" class="${x.renk}" aria-pressed="${m.durum === a}">${x.ad}</button>`)).join('');
  return `<div class="kart">
    ${m.ad && m.ad !== isim(m) ? `<p class="soluk">${k(m.ad)}</p>` : ''}
    <div class="isler">
      ${m.telefon ? `<a class="ana" href="tel:${k(m.telefon)}">Ara ${k(telefonGoster(m.telefon))}</a><a href="https://wa.me/${k(wa)}" target="_blank" rel="noopener">WhatsApp</a>` : '<span class="soluk">Numara vermedi</span>'}
      ${m.instagram ? `<a href="https://www.instagram.com/${k(m.instagram)}/" target="_blank" rel="noopener">Instagram</a>` : ''}
    </div>
    <h2>Konuşma özeti</h2><p class="metin">${m.ozet ? k(m.ozet) : 'Henüz yazılmadı.'}</p>
    ${m.notlar ? `<h2>Notlar</h2><p class="metin">${k(m.notlar)}</p>` : ''}
    <h2>Durumu değiştir</h2>
    <div class="durumlar">${durumlar}<button data-numune class="yesil" aria-pressed="${m.etiketler.includes('numune')}">Numune istiyor</button></div>
    <div class="isler"><button data-is="not">Not ekle</button><button data-is="duzenle">Düzenle</button><button data-is="sil" class="tehlike">Sil</button></div>
  </div>`;
}
// Sırası değişen satırlar yeni yerine kayar. Ekran dışına giden satır, ekranın kenarına kadar kayar.
function kaydir(once, giden) {
  const H = innerHeight;
  for (const li of $('liste').querySelectorAll('li')) {
    const r = li.getBoundingClientRect(), kenar = (y) => Math.max(-r.height - 20, Math.min(H + 20, y));
    if (!once.has(li.id)) continue;
    const bas = kenar(once.get(li.id)), son = kenar(r.top);
    if (Math.abs(bas - son) < 1) continue;
    const one = li.id === 'm-' + giden;
    li.classList.add('kayar'); li.classList.toggle('one', one);
    li.animate([{ transform: `translateY(${bas - r.top}px)` }, { transform: `translateY(${son - r.top}px)` }], { duration: one ? 650 : 450, easing: 'cubic-bezier(.3,.7,.2,1)' })
      .onfinish = () => li.classList.remove('kayar', 'one');
  }
}
// giden: durumu değişen kişi. Verilirse yer değişimi animasyonla gösterilir.
function ciz(giden) {
  const once = giden && !matchMedia('(prefers-reduced-motion: reduce)').matches
    && new Map([...$('liste').querySelectorAll('li')].map((li) => [li.id, li.getBoundingClientRect().top]));
  const hepsi = liste(), s = sirala(hepsi).filter((m) => aramayaUyar(m, d.sorgu));
  const t = sayim(hepsi);
  $('sayim').textContent = `${t.kisi} kişi, ${t.alacak} alacak, ${t.siparis.toLocaleString('tr-TR')} lamba sipariş`;
  $('baglanti').classList.toggle('canli', d.bagli);
  $('serit').hidden = !veri.deneme && d.bagli;
  $('serit').textContent = veri.deneme ? 'Deneme modu: kayıtlar yalnızca bu tarayıcıda.' : 'Bağlanıyor. Ekrandaki bilgiler güncel olmayabilir.';
  let no = 0;
  const bolum = (ad, r) => {
    const x = s.filter((m) => renk(m) === r);
    return x.length ? `<h2 class="bolum">${ad}<span>${x.length}</span></h2><ul>${x.map((m) => satir(m, ++no)).join('')}</ul>` : '';
  };
  $('liste').innerHTML = bolum('Dönülecekler', 'yesil') + bolum('Uğraşmayın', 'gri')
    || `<p class="bos">${hepsi.length ? 'Bu aramaya uyan kimse yok.' : 'Liste boş.'}</p>`;
  if (once) kaydir(once, giden);
}

const yerlestir = (m) => {
  // Geç gelen eski bir canlı mesaj, yeni kaydın üstüne yazmasın.
  const eski = d.musteriler.get(m.id);
  const yeni = !eski || new Date(m.guncelleme) - new Date(eski.guncelleme);
  if (yeni === true || yeni >= 0) d.musteriler.set(m.id, m);
  return yeni === true || yeni > 0;
};
function yenilemeCiz() {
  const h = yenilemeHali(d.yenileme);
  $('yenile').hidden = !h;
  $('yenile').disabled = Boolean(h?.mesgul);
  $('yenile').classList.toggle('doner', Boolean(h?.mesgul));
  $('sonYenileme').textContent = h?.metin || '';
}
async function yenile() {
  const [m, y] = await Promise.all([veri.musteriler(), veri.yenileme().catch(() => d.yenileme)]);
  d.musteriler = new Map(m.map((x) => [x.id, x]));
  d.yenileme = y;
  yenilemeCiz(); ciz();
}
async function degistir(id, alanlar) {
  try { if (yerlestir(await veri.guncelle(id, alanlar))) ciz(id); return true; } catch (h) { bildir(hataMetni(h)); return false; }
}

// ---------- Pencereler ----------
const pencere = $('pencere');
function pencereAc(html, gonder) {
  pencere.innerHTML = `<form novalidate>${html}<p class="hata" role="alert"></p><div class="isler son"><button type="button" data-kapat>Vazgeç</button><button class="ana" data-kaydet>Kaydet</button></div></form>`;
  const form = pencere.firstChild;
  form.onsubmit = async (e) => {
    e.preventDefault();
    const b = form.querySelector('[data-kaydet]'), hata = form.querySelector('.hata');
    b.disabled = true; hata.textContent = '';
    try { const s = await gonder(form); if (s) hata.textContent = s; else pencere.close(); } catch (h) { hata.textContent = hataMetni(h); }
    b.disabled = false;
  };
  pencere.showModal();
}
pencere.addEventListener('click', (e) => { if (e.target.closest('[data-kapat]')) pencere.close(); });

function musteriFormu(m) {
  const v = m || { instagram: '', ad: '', telefon: '', durum: 'aranacak', ara_tarih: null, etiketler: [], ozet: '' };
  pencereAc(`<h1>${m ? 'Düzenle' : 'Müşteri ekle'}</h1>
    <label>Instagram adı<input name="instagram" value="${k(v.instagram)}" autocapitalize="off" autocorrect="off" spellcheck="false"></label>
    <label>Ad ya da mekan<input name="ad" value="${k(v.ad)}" maxlength="200"></label>
    <label>Telefon<input name="telefon" type="tel" value="${k(telefonGoster(v.telefon))}"></label>
    <label>Durum<select name="durum">${Object.entries(DURUMLAR).map(([a, x]) => `<option value="${a}" ${v.durum === a ? 'selected' : ''}>${x.ad}</option>`).join('')}</select></label>
    <label>Sonra aranacaksa tarihi<input name="ara_tarih" type="date" value="${k(v.ara_tarih)}"></label>
    <label>Etiketler, / ile ayırın<input name="etiketler" value="${k(v.etiketler.join(' / '))}" placeholder="numune / 20 adet"></label>
    <label>Konuşma özeti<textarea name="ozet" rows="6" maxlength="8000">${k(v.ozet)}</textarea></label>`, async (form) => {
    const f = Object.fromEntries(new FormData(form));
    const y = { instagram: instagramDuzelt(f.instagram), ad: f.ad.trim(), telefon: telefonDuzelt(f.telefon), durum: f.durum, ara_tarih: f.ara_tarih || null, etiketler: etiketAyir(f.etiketler), ozet: f.ozet.trim() };
    if (!y.instagram && !y.ad && !y.telefon) return 'Instagram adı, ad ya da telefondan en az birini yazın.';
    const ayni = liste().find((x) => x.id !== m?.id && ((y.instagram && x.instagram === y.instagram) || (y.telefon && x.telefon === y.telefon)));
    if (ayni) return `Bu müşteri zaten listede: ${isim(ayni)}`;
    if (m) {
      // Yalnızca değişen alanlar gider; ortağın aynı anda değiştirdiği başka alan ezilmez.
      const fark = Object.fromEntries(Object.entries(y).filter(([a, x]) => JSON.stringify(x) !== JSON.stringify(m[a])));
      if (Object.keys(fark).length) yerlestir(await veri.guncelle(m.id, fark));
    } else { const [n] = await veri.ekle([y]); yerlestir(n); d.acik = n.id; }
    ciz(); bildir('Kaydedildi');
    return '';
  });
}
function notFormu(m) {
  pencereAc(`<h1>${k(isim(m))}</h1><label>Not<textarea name="metin" rows="5" maxlength="2000" autofocus></textarea></label>`, async (f) => {
    const metin = f.metin.value.trim();
    if (!metin) return 'Not boş.';
    const eski = d.musteriler.get(m.id).notlar;
    const tarih = new Date().toLocaleDateString('tr-TR', { day: 'numeric', month: 'long' });
    yerlestir(await veri.guncelle(m.id, { notlar: `${tarih}: ${metin}${eski ? '\n' + eski : ''}` }));
    ciz(); return '';
  });
}
function aldiFormu(m) {
  pencereAc(`<h1>${k(isim(m))} aldı</h1><label>Kaç lamba aldı?<input name="n" type="number" inputmode="numeric" min="1" max="100000" value="${adet(m) || ''}" autofocus></label>`, async (f) => {
    const n = Number(f.n.value);
    if (!Number.isInteger(n) || n < 1 || n > 100000) return 'Lamba sayısını yazın.';
    yerlestir(await veri.guncelle(m.id, { durum: 'aldi', ara_tarih: null, etiketler: adetYaz(d.musteriler.get(m.id), n) }));
    ciz(m.id); return '';
  });
}
function menu() {
  pencere.innerHTML = `<form><h1>Menü</h1><button type="button" data-is="indir">Excel için indir (yedek)</button><button type="button" data-is="aktar">Dosyadan aktar</button>${veri.deneme ? '' : '<button type="button" data-is="cikis">Çıkış yap</button>'}<button type="button" data-kapat>Kapat</button></form>`;
  pencere.showModal();
}
function indir() {
  const s = sirala(liste()).map((m) => [m.instagram, m.ad, telefonGoster(m.telefon), durumYaz(m), m.etiketler.join(' / '), m.ozet, m.notlar]);
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([csv([['Instagram', 'Ad', 'Telefon', 'Durum', 'Etiketler', 'Özet', 'Notlar'], ...s])], { type: 'text/csv' }));
  a.download = `musteriler-${gunYaz(new Date())}.csv`; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
function aktar() {
  const g = document.createElement('input');
  g.type = 'file'; g.accept = '.json,application/json';
  g.onchange = async () => {
    try {
      const ham = JSON.parse(await g.files[0].text()), kayitli = new Set(liste().map((m) => m.instagram).filter(Boolean));
      const yeni = (Array.isArray(ham) ? ham : []).map(kayitTemizle).filter((m) => m && !(m.instagram && kayitli.has(m.instagram)));
      if (yeni.length) await veri.ekle(yeni);
      await yenile(); bildir(`${yeni.length} müşteri aktarıldı`);
    } catch (h) { bildir(h instanceof SyntaxError ? 'Dosya okunamadı.' : hataMetni(h)); }
  };
  g.click();
}

// ---------- Olaylar ----------
const isler = {
  not: notFormu, duzenle: musteriFormu, indir, aktar,
  cikis: async () => { await veri.cikis(); location.reload(); },
  sil: async (m) => { d.acik = null; if (await degistir(m.id, { silindi: true })) bildir(`${isim(m)} silindi`, 'Geri al', () => degistir(m.id, { silindi: false })); },
};
document.addEventListener('click', (e) => {
  const h = e.target.closest('[data-ac],[data-durum],[data-sonra],[data-numune],[data-is]');
  if (!h) return;
  const m = d.musteriler.get(d.acik);
  if (h.dataset.ac) {
    d.acik = d.acik === h.dataset.ac ? null : h.dataset.ac;
    ciz();
    const y = d.musteriler.get(d.acik);
    if (y?.yeni_mesaj) degistir(y.id, { yeni_mesaj: false });
    if (y) $('m-' + y.id)?.scrollIntoView({ block: 'nearest' });
  } else if (h.dataset.durum === 'aldi') aldiFormu(m);
  else if (h.dataset.durum) degistir(m.id, { durum: h.dataset.durum, ara_tarih: null });
  else if (h.dataset.sonra) degistir(m.id, { durum: 'sonra', ara_tarih: gunSonra(Number(h.dataset.sonra)) });
  else if ('numune' in h.dataset) degistir(m.id, { etiketler: m.etiketler.includes('numune') ? m.etiketler.filter((x) => x !== 'numune') : ['numune', ...m.etiketler] });
  else { if (pencere.open) pencere.close(); isler[h.dataset.is](m); }
});
$('ekle').onclick = () => musteriFormu();
$('menu').onclick = menu;
$('yenile').onclick = async () => {
  $('yenile').disabled = true;
  try {
    d.yenileme = await veri.yenilemeYaz({ istendi: new Date().toISOString() });
    yenilemeCiz();
    await veri.yenileBasla();
    await yenile();
  } catch (h) { bildir(hataMetni(h)); }
  yenilemeCiz();
};
$('ara').oninput = (e) => { d.sorgu = e.target.value; ciz(); };
$('girisForm').onsubmit = async (e) => {
  e.preventDefault();
  const b = e.target.querySelector('button');
  b.disabled = true; $('gHata').textContent = '';
  try { await veri.giris($('gSifre').value); $('gSifre').value = ''; await basla(); } catch (h) { $('gHata').textContent = hataMetni(h); }
  b.disabled = false;
};

let kurulu = false;
async function basla() {
  if (!await veri.oturum()) { $('giris').hidden = false; $('uygulama').hidden = true; return; }
  await yenile();
  $('giris').hidden = true; $('uygulama').hidden = false;
  if (kurulu) return;
  kurulu = true;
  const dene = () => yenile().catch(() => {});
  veri.dinle({
    musteri: (m) => { if (yerlestir(m)) ciz(m.id); },
    yenileme: (y) => { d.yenileme = y; yenilemeCiz(); },
    yenile: dene,
    // Bağlantı her kurulduğunda arada kaçan değişiklikleri topla.
    baglanti: (v) => { d.bagli = v; ciz(); if (v && !veri.deneme) dene(); },
  });
  setInterval(yenilemeCiz, 20000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) dene(); });
}
if ('serviceWorker' in navigator && sunucuVar) navigator.serviceWorker.register('sw.js').catch(() => {});
basla().catch((h) => { $('uygulama').hidden = true; $('giris').hidden = false; $('gHata').textContent = hataMetni(h); });
