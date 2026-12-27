// Veri katmanı. İki kaynak aynı işlevleri sunar:
//   sunucu() → Supabase (ortak, canlı)      deneme() → bu tarayıcı (kurulumdan önce denemek için)
import { SUPABASE_URL, SUPABASE_ANAHTAR, ORTAK_EPOSTA } from './ayar.js';

export const sunucuVar = Boolean(SUPABASE_URL && SUPABASE_ANAHTAR && ORTAK_EPOSTA);

function sunucu() {
  const sb = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANAHTAR);
  const al = async (istek) => {
    const { data, error } = await istek;
    if (error) throw error;
    return data;
  };
  return {
    deneme: false,
    async oturum() { return Boolean((await sb.auth.getSession()).data.session); },
    async giris(password) { await al(sb.auth.signInWithPassword({ email: ORTAK_EPOSTA, password })); },
    async cikis() { await sb.removeAllChannels(); await sb.auth.signOut({ scope: 'local' }); },
    async musteriler() {
      // Sunucu tek istekte en çok 1000 satır verir; hepsi gelene kadar sayfa sayfa al.
      const hepsi = [];
      for (;;) {
        const parca = await al(sb.from('musteriler').select('*').order('id').range(hepsi.length, hepsi.length + 999));
        hepsi.push(...parca);
        if (parca.length < 1000) return hepsi;
      }
    },
    ekle: (liste) => al(sb.from('musteriler').insert(liste).select()),
    guncelle: (id, alanlar) => al(sb.from('musteriler').update(alanlar).eq('id', id).select().single()),
    // Yenile butonu: Instagram'ı sunucudaki "yenile" işlevi okur (kurulum/yenile/index.ts).
    async yenileBasla() { const { error } = await sb.functions.invoke('yenile', { method: 'POST' }); if (error) throw error; },
    yenileme: () => al(sb.from('yenileme').select('*').single()),
    yenilemeYaz: (alanlar) => al(sb.from('yenileme').update(alanlar).eq('id', 1).select().single()),
    dinle({ musteri, yenileme, baglanti }) {
      sb.channel('takip')
        .on('postgres_changes', { event: '*', schema: 'public', table: 'musteriler' }, (o) => o.new?.id && musteri(o.new))
        .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'yenileme' }, (o) => yenileme(o.new))
        .subscribe((d) => baglanti(d === 'SUBSCRIBED'));
    },
  };
}

function deneme() {
  const ANAHTAR = 'takip-deneme-2';
  const oku = () => JSON.parse(localStorage.getItem(ANAHTAR) || '[]');
  const yaz = (d) => localStorage.setItem(ANAHTAR, JSON.stringify(d));
  const simdi = () => new Date().toISOString();
  return {
    deneme: true,
    oturum: async () => true,
    musteriler: async () => oku(),
    yenileme: async () => null,
    async ekle(liste) {
      const yeni = liste.map((m) => ({
        id: crypto.randomUUID(), instagram: '', ad: '', telefon: '', durum: 'fiyat_sordu', ara_tarih: null, etiketler: [], ozet: '', notlar: '',
        yeni_mesaj: false, sohbet_id: null, sohbet_izi: '', son_mesaj: null, silindi: false, olusturma: simdi(), guncelleme: simdi(), ...m,
      }));
      yaz([...oku(), ...yeni]);
      return yeni;
    },
    async guncelle(id, alanlar) {
      const d = oku(), m = d.find((x) => x.id === id);
      if (!m) throw new Error('Müşteri bulunamadı');
      Object.assign(m, alanlar, { guncelleme: simdi() });
      yaz(d);
      return m;
    },
    dinle({ yenile, baglanti }) {
      baglanti(true);
      addEventListener('storage', (e) => { if (e.key === ANAHTAR) yenile(); });
    },
  };
}

export const veri = sunucuVar ? sunucu() : deneme();
