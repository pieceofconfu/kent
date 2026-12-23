# 🃏 KENT — Gerçek Zamanlı 4 Kişilik Online Kart Oyunu

[![React](https://img.shields.io/badge/React-18-61DAFB?logo=react&logoColor=white)](https://react.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3-06B6D4?logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![WebSocket](https://img.shields.io/badge/WebSocket-Ger%C3%A7ek_Zamanl%C4%B1-10B981)](https://developer.mozilla.org/en-US/docs/Web/API/WebSockets_API)
[![Cloudflare Workers](https://img.shields.io/badge/Cloudflare-Workers_%2B_Durable_Objects-F38020?logo=cloudflare&logoColor=white)](https://workers.cloudflare.com/)
[![Node.js](https://img.shields.io/badge/Node.js-Testler_22%2F22-339933?logo=nodedotjs&logoColor=white)](https://nodejs.org/)

**KENT**, PC ve mobil tarayıcılarda düşük gecikmeyle oynanabilen, saf WebSocket ve sunucu doğrulamalı **Adil Tokat Gecikme Telafisi (Fair Slap Lag Compensation)** ile çalışan gerçek zamanlı 4 kişilik online kart oyunudur.

Ortak oyun motoru (`shared/`) hem yerel **Node.js WebSocket sunucusunda** hem de **Cloudflare Workers + Durable Objects** üzerinde birebir aynı şekilde çalışır; böylece bilgisayarın kapalıyken bile 7/24 ücretsiz olarak yayınlayıp arkadaşlarınla oynayabilirsin.

---

## 📸 Oyundan Ekran Görüntüleri

| Lobi ve Masa Seçimi | Masa Bekleme Odası (4/4 Oyuncu & Botlar) |
| :---: | :---: |
| ![KENT Lobi Ekranı](docs/screenshots/01-lobi.png) | ![Masa Bekleme Odası](docs/screenshots/02-masa-bekleme.png) |

| Aktif Oyun Masası | Oyun Kuralları Penceresi |
| :---: | :---: |
| ![Aktif Oyun Masası](docs/screenshots/03-oyun-masasi.png) | ![KENT Kuralları](docs/screenshots/04-kurallar.png) |

---

## ✨ Öne Çıkan Özellikler

- **Numaralı Masa Lobisi (`1–999`) ve Davet Linki:** Takma adını yazıp istediğin masa numarasını seçersin (ör. Masa `#3`). Masa boşsa kurucu olarak ilk sen oturursun; aynı numarayı seçen veya `?masa=3` davet linkine tıklayan arkadaşların doğrudan aynı masaya katılır.
- **Tek Başına Oynama & Bot Desteği:** Eksik koltukları tek tıkla akıllı botlarla (**Bot Zeynep, Bot Kerem, Bot Defne...**) doldurup 4 kişiyi beklemeden hemen oyuna başlayabilirsin.
- **Adil Tokat Gecikme Telafisi (Fair Slap Lag Compensation):** Sunucu, her istemcinin gerçek gidiş-dönüş süresini (RTT) doğrulamalı ping yoklamalarıyla ölçer ve çift kart tokatlarında ağ gecikmesi farkını adil şekilde telafi eder (hileye karşı en fazla `60 ms` üst limitlidir).
- **Sunucu Otoriteli Güvenli Oyun Motoru:** Kapalı oyuncu desteleri istemciye asla sızdırılmaz; tüm kart açma, ceza, tokat ve kazanma kuralları sunucu tarafında doğrulanır.
- **Akıcı Masaüstü ve Mobil Deneyim:** Framer Motion kart animasyonları, Web Audio API ile üretilen canlı kart/tokat/zafer ses efektleri, mobil titreşim (haptic) desteği ve canlı gecikme (`ms`) göstergesi.
- **7/24 Ücretsiz Cloudflare Yayını:** Workers Free Plan + SQLite Durable Objects uyumluluğu sayesinde sunucu masrafı olmadan her yerden erişilebilir.

---

## 📜 Oyun Kuralları

### 1. Dağıtım (52 Kart · 4 Oyuncu)
- 52'lik standart iskambil destesi karıştırılır ve 4 oyuncuya **13'er kapalı kart** olarak dağıtılır.
- Kimse kendi destesini göremez; sıra saat yönünde ilerler ve sırası gelen oyuncu destesinin en üstündeki kartı ortaya açar.

### 2. Çift Kart — Tokat / El Koy
- Ortadaki en üst iki kartın değeri aynıysa (ör. **Kupa 7 + Maça 7**), kartı bitip izleyiciye düşenler dahil **herkes** tokat atabilir.
- Sunucuya en hızlı ulaşan oyuncu ortadaki tüm kartları toplar ve kendi destesinin en altına ekler.
- **Hatalı Tokat Cezası:** Üstteki iki kart eşleşmiyorken tokat atan oyuncunun destesinin en üstündeki **1 kart**, ortadaki yığının en altına gider.

### 3. Özel Kart Cezaları
Bir oyuncu özel kart açtığında sıradaki aktif oyuncunun başka bir özel kart bulması için belirli sayıda hakkı olur:

| Özel Kart | Sembol | Sıradaki Oyuncunun Hakkı |
| :--- | :---: | :---: |
| **Kral** | `K` | **1 hak** |
| **Kız** | `Q` | **2 hak** |
| **Vale / Joker** | `J` | **3 hak** |
| **As** | `A` | **4 hak** |

- Sıradaki oyuncu hakları bitmeden başka bir özel kart açarsa mevcut ceza iptal olur ve yeni ceza bir sonraki oyuncuya devreder.
- Hakları bittiğinde özel kart açamazsa, cezayı başlatan oyuncu ortadaki tüm kartları kazanır.
- Ceza devam ederken üst üste aynı değerde iki kart (çift) düşerse, yine **tokat atarak** ortayı çalmak mümkündür.

### 4. Geri Dönüş (İzleyici Modu) ve Kazanma
- Elindeki kartları biten oyuncu **İzleyici** durumuna geçer; normal turlarda sırası atlanır ancak ortaya çift düştüğünde tokat atarak kart toplayıp oyuna **geri dönebilir**.
- 3 oyuncu `0` kartta kalıp 1 oyuncu **52 kartın tamamını** topladığında oyun biter ve o oyuncu **KENT** şampiyonu olur.

---

## ⌨️ Kontroller ve Kısayollar

| Aksiyon | Masaüstü (PC) | Mobil / Dokunmatik |
| :--- | :--- | :--- |
| **Kart Aç** | `Space`, `Enter` veya **KART AÇ** butonu | **KART AÇ** butonuna dokun |
| **Tokat / El Koy** | `F` tuşu, orta desteye tık veya **TOKAT / EL KOY** butonu | Orta desteye veya **TOKAT / EL KOY** butonuna dokun |

---

## 🏗️ Proje Yapısı

```text
kent/
├── client/                  # React 18 + Vite + Tailwind CSS + Framer Motion arayüzü
│   └── src/
│       ├── components/      # PlayingCard, CenterPile, PlayerSeat, ActionBar, RulesModal, vb.
│       ├── hooks/           # useSocket.js (WebSocket bağlantısı ve ping/RTT yönetimi)
│       ├── pages/           # LobbyPage.jsx ve GamePage.jsx
│       └── utils/           # sound.js (Web Audio ses efektleri ve titreşim)
├── shared/                  # Ortamdan bağımsız ortak oyun çekirdeği
│   ├── deck.js              # 52 kart oluşturma, karıştırma, dağıtım ve Türkçe kart etiketleri
│   ├── gameEngine.js        # Saf oyun kuralları, özel kart cezaları, tokat ve kazanma kontrolü
│   └── tableManager.js      # Masa lobisi, bot yapay zekâsı ve adil tokat gecikme telafisi
├── server/                  # Yerel geliştirme için Node.js (Express + ws) sunucusu
│   ├── index.js             # WebSocket (/ws) ve sağlık kontrolü (/health) uç noktaları
│   └── test/                # 22 birim testini içeren node:test test paketi
├── worker/                  # Cloudflare Workers + Durable Objects (KentHub) giriş noktası
│   └── index.js
├── docs/screenshots/        # README ekran görüntüleri
├── wrangler.toml            # Cloudflare Workers ve Durable Objects yapılandırması
└── package.json             # Kök çalışma ve yayınlama komutları
```

---

## 🚀 Yerel Kurulum ve Çalıştırma

### Gereksinimler
- **Node.js** 20 veya üzeri
- **npm**

### 1. Depoyu klonla ve bağımlılıkları kur
```powershell
git clone https://github.com/pieceofconfu/kent.git
cd kent
npm run install:all
```

### 2. Birim testlerini çalıştır
```powershell
npm test
```
> Toplam **7 test paketi / 22 birim testi** (52 kart koruması, çift kart tokat, hatalı tokat cezası, `K/Q/J/A` özel kart cezaları, ceza devri, izleyici geri dönüşü, masa lobisi, botlar ve adil gecikme telafisi) otomatik olarak doğrulanır.

### 3. Yerel sunucu ve istemciyi başlat
İki ayrı terminalde şu komutları çalıştır:

```powershell
# 1. Terminal — WebSocket sunucusu (http://localhost:3001)
npm run dev:server

# 2. Terminal — Vite istemci arayüzü (http://localhost:5173)
npm run dev:client
```

Tarayıcıdan `http://localhost:5173` adresini açarak oynayabilirsin.

---

## ☁️ Ücretsiz 7/24 Cloudflare Yayınlama

> Gereksinim: Ücretsiz bir [Cloudflare hesabı](https://dash.cloudflare.com/sign-up) (Workers Free Plan + SQLite Durable Objects ücretsiz kotasıyla çalışır).

1. Cloudflare hesabına bir kez giriş yap:
   ```powershell
   npx wrangler login
   ```
2. İstemciyi derle ve Cloudflare Workers + Durable Objects üzerine yayınla:
   ```powershell
   npm run deploy:cloudflare
   ```
3. Çıktıda verilen adresi (ör. `https://kent-game.<kullanici>.workers.dev`) arkadaşlarına gönder — herkes telefonundan veya bilgisayarından girip aynı masa numarasına oturarak anında oynayabilir.

---

## 🧪 Test Kapsamı

- **Deste ve Dağıtım:** 52 benzersiz kartın 4 oyuncuya 13'er eşit dağıtımı ve orijinal destenin bozulmaması.
- **Tokat ve Hatalı Tokat Cezası:** Çift kartta ortayı alma, yanlış tokatta üstten 1 kart ceza ve 0 kartlı izleyicinin güvenli hata yönetimi.
- **Özel Kart Cezaları (`K=1`, `Q=2`, `J=3`, `A=4`):** Hak sayımı, ceza ortasında başka özel kartla devir, ceza sırasında çift düşerse tokatla çalma.
- **Eleme, Geri Dönüş ve Kazanma:** 0 kartta izleyici olma, tokatla oyuna dönme ve 52 kartı toplayınca anında galibiyet.
- **Güvenlik ve Değişmezler:** İstemci anlık görüntüsünde gizli kartların sızmaması ve uzun oyun dizilerinde 52 kart korunumu.
- **Lobi ve Adil Gecikme Telafisi:** Masa oluşturma/katılma, bot ekleme/çıkarma, kurucu devri ve `60 ms` üst limitli adil tokat telafisi.
