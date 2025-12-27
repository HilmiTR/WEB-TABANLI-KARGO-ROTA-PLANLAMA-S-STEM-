# Kargo Rota Planlama Sistemi

Kocaeli Üniversitesi için kargo ve rota planlama web uygulaması.

## Proje Özellikleri

- **Kullanıcı Paneli**: Kargo gönderme ve kendi rotasını görüntüleme
- **Yönetici Paneli**: İstasyon yönetimi, rota planlama, rota görselleştirme ve istatistikler
- **Rota Optimizasyonu**: Heuristic yaklaşım ile VRP (Vehicle Routing Problem) çözümü
- **Harita Entegrasyonu**: OpenStreetMap ile istasyon ve rota görselleştirme
- **İki Problem Tipi**:
  - Sınırsız araç problemi
  - Belirli sayıda araç problemi

## Kurulum

### Gereksinimler
- Node.js (v14 veya üzeri)
- npm veya yarn

### Adımlar

1. Tüm bağımlılıkları yükleyin:
```bash
npm run install-all
```

2. Sunucuyu başlatın:
```bash
npm run server
```

3. İstemciyi başlatın (yeni bir terminalde):
```bash
npm run client
```

Veya her ikisini birlikte çalıştırmak için:
```bash
npm run dev
```

## Kullanım

### Önemli: Backend'i Önce Başlatın!

1. **Önce backend sunucusunu başlatın:**
```bash
cd server
npm start
```
Backend `http://localhost:5000` adresinde çalışacaktır.

2. **Sonra frontend'i başlatın:**
```bash
cd client
npm start
```
Frontend `http://localhost:3000` adresinde çalışacaktır.

### Erişim Adresleri

- **Kullanıcı Paneli**: http://localhost:3000/user
- **Yönetici Paneli**: http://localhost:3000/admin
- **API**: http://localhost:5000/api

### Sorun Giderme

**"Network Error" veya "Backend sunucusuna bağlanılamıyor" hatası alıyorsanız:**
1. Backend sunucusunun çalıştığından emin olun (port 5000)
2. Terminal'de `cd server && npm start` komutunu çalıştırın
3. Backend başarıyla başladığında "Server running on port 5000" mesajını görmelisiniz
4. Tarayıcıda `http://localhost:5000/api/stations` adresine giderek backend'in çalıştığını test edebilirsiniz

## Veritabanı

SQLite veritabanı otomatik olarak `server/database.sqlite` dosyasında oluşturulur.

## Özellikler

### Kullanıcı Paneli
- İstasyon seçimi
- Kargo gönderme (ağırlık, kargo sayısı)
- Kendi rotasını görüntüleme (sadece kendi aracının rotası)

### Yönetici Paneli
- İstasyon ekleme/yönetme
- Rota planlama (sınırsız veya belirli sayıda araç)
- Tüm araçların rotalarını haritada görüntüleme
- Maliyet analizi ve istatistikler
- Grafik ve tablo görünümleri

## Teknolojiler

- **Backend**: Node.js, Express, SQLite
- **Frontend**: React, React Router, Leaflet, Recharts
- **Algoritma**: Nearest Neighbor Heuristic for VRP

## Notlar

- Mesafe hesaplaması Haversine formülü kullanılarak yapılmaktadır
- Rota maliyeti: 1 TL/km
- Başlangıç araçları: 500kg, 750kg, 1000kg (kiralama maliyeti yok)
- Ek araç kiralama maliyeti: 200 TL (500kg kapasiteli)



