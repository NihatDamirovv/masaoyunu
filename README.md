# MasaOyunu

Android və iOS üçün Flutter oyun kolleksiyası. Kataloqda 29 oyun var. Oyun ekranları, botlar, qaydalar, səslər və təlim videoları tətbiqlə birlikdə saxlanılır. Oynamaq üçün hesab və server tələb olunmur.

Flutter kataloqu, oyun seçimini və naviqasiyanı idarə edir. MasaOyunu.az-ın oyun taxtaları və qaydaları yerli WebView paketində işləyir. Eyni telefonda oynanan gizli oyunlarda növbə dəyişəndə oyunçunun əli və ya taxtası örtülür.

- **Dostla oyna** eyni telefonda yerli oyun açır. Birinci tərəf mavidir, ikinci tərəf qırmızıdır. Uyğun oyunlarda daha çox iştirakçı seçilə bilər.
- **Botla oyna** Asan, Orta və Çətin səviyyələri təklif edir.
- **Tək oyna** 2048, Sudoku və digər fərdi oyunların rejimidir.
- Yerli Sahil yarışı eyni trasda növbəli vaxt yarışı kimi oynanır. Yerli Okey 101-də iki dost və iki bot, Vampir–Kəndlidə isə ən azı dörd iştirakçı olur.

## Android

Telefonda quraşdırıb sınamaq üçün dist qovluğundakı MasaOyunu-Android.apk faylından istifadə et. Paket sınaq açarı ilə imzalanıb.

Flutter ilə yenidən yığmaq və yoxlamaq üçün aşağıdakı əmrləri layihənin əsas qovluğunda işə sal.

    flutter pub get
    flutter analyze
    flutter test
    flutter build apk --release

Google Play üçün buraxılış imzası sazlandıqdan sonra flutter build appbundle --release ilə AAB yığılır. iOS mənbə kodu ios qovluğundadır. İmzalanmış iOS paketi macOS, Xcode və Apple Developer imzası ilə yığılır.

## Paketdəki oyun kodunu yeniləmək

Hazır oyun faylları assets/game qovluğundadır. Flutter build zamanı Node.js lazım olmur. Oyun ekranları dəyişəndə paket yenidən yığıla bilər.

    npm ci
    npm run build:games
    npm run build:covers
    npm run test:games

Son iki əmr Edge-i pəncərəsiz işlədir və emulator açmır. Başqa Chromium kanalı üçün MASA_BROWSER mühit dəyişənini təyin etmək olar. Testlər yerli faylları şəbəkə bağlı rejimdə açır.

Əsas MasaOyunu.az layihəsindən yeni dəyişiklikləri bu mobil nüsxəyə gətirmək üçün əvvəlcə həmin layihədə npm ci işlətdikdən sonra node engine/sync-from-project.mjs əmrinə həmin layihə qovluğunun yolunu ötür. Ardınca node engine/adapt-project.mjs, node engine/adapt-okey.mjs və node engine/adapt-colors.mjs əmrlərini, sonra isə yuxarıdakı paket və test əmrlərini işə sal.
