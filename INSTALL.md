# Kurulum Talimatları

## Gereksinimler
- Node.js (v14 veya üzeri)
- npm (Node.js ile birlikte gelir)

## Adım Adım Kurulum

### 1. Bağımlılıkları Yükleyin

Proje kök dizininde:
```bash
npm install
```

Sunucu bağımlılıklarını yükleyin:
```bash
cd server
npm install
cd ..
```

İstemci bağımlılıklarını yükleyin:
```bash
cd client
npm install
cd ..
```

Veya tek komutla:
```bash
npm run install-all
```

### 2. Sunucuyu Başlatın

Yeni bir terminal penceresi açın ve:
```bash
cd server
npm start
```

Sunucu `http://localhost:5000` adresinde çalışacaktır.

### 3. İstemciyi Başlatın

Yeni bir terminal penceresi açın ve:
```bash
cd client
npm start
```

İstemci `http://localhost:3000` adresinde çalışacaktır.

### 4. Veya Her İkisini Birlikte Çalıştırın

Proje kök dizininde:
```bash
npm run dev
```

Bu komut hem sunucuyu hem de istemciyi birlikte başlatır.

## Kullanım

1. Tarayıcınızda `http://localhost:3000` adresine gidin
2. **Kullanıcı Paneli** veya **Yönetici Paneli** seçeneklerinden birini seçin

### Kullanıcı Paneli
- İstasyon seçerek kargo gönderebilirsiniz
- Kendi rotanızı görüntüleyebilirsiniz (sadece kendi aracınızın rotası)

### Yönetici Paneli
- İstasyon ekleyebilir ve yönetebilirsiniz
- Rota planlaması yapabilirsiniz (sınırsız veya belirli sayıda araç)
- Tüm rotaları haritada görüntüleyebilirsiniz
- İstatistikleri ve grafikleri görüntüleyebilirsiniz

## Veritabanı

SQLite veritabanı otomatik olarak `server/database.sqlite` dosyasında oluşturulur.
Başlangıçta 3 araç (500kg, 750kg, 1000kg) ve 12 Kocaeli ilçesi otomatik olarak eklenir.

## Sorun Giderme

### Port zaten kullanımda hatası
- Sunucu portunu değiştirmek için `server/index.js` dosyasındaki `PORT` değişkenini değiştirin
- İstemci portunu değiştirmek için `client/package.json` dosyasındaki `start` script'ine `PORT=3001` ekleyin

### CORS hatası
- Sunucu `cors` paketini kullanıyor, bu sorun olmamalı
- Eğer sorun devam ederse, `server/index.js` dosyasındaki CORS ayarlarını kontrol edin

### Veritabanı hatası
- `server/database.sqlite` dosyasını silip sunucuyu yeniden başlatın
- Veritabanı otomatik olarak yeniden oluşturulacaktır



