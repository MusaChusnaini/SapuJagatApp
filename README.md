# SapuJagatApp

**SapuJagat: Manejemen Cleaning Service Rumah**

Aplikasi mobile untuk membantu pelanggan memesan layanan kebersihan rumah serta membantu cleaner mengelola pekerjaan, jadwal, dan ketersediaan secara terintegrasi.

| Informasi | Keterangan |
| --- | --- |
| Nama aplikasi | SapuJagat |
| Versi | 1.0.0 |
| Platform | Android |
| Framework | React Native, Expo SDK 58, TypeScript |
| Backend | Supabase (PostgreSQL, Auth, Realtime, Edge Functions) |
| Android package | `com.mykisah.sapujagat` |
| EAS project | [`@the-sigmas/demo`](https://expo.dev/accounts/the-sigmas/projects/demo) |
| Output | Standalone APK (profil `preview`) |

## Fitur Utama

### Customer

- Registrasi, login, logout, dan pemulihan sesi login.
- Melihat katalog layanan kebersihan rumah beserta harga dan durasi pengerjaan.
- Mencari cleaner berdasarkan nama serta melihat rating dan status ketersediaan.
- Dashboard menampilkan maksimal dua cleaner dengan pilihan **Lihat semua**.
- Memilih layanan, cleaner, alamat hunian, jadwal, dan catatan pesanan.
- Meninjau ringkasan pemesanan dan menyimpan booking.
- Validasi jadwal cleaner yang bentrok dengan dialog yang informatif.
- Melihat pekerjaan/pesanan aktif dan riwayat berdasarkan status.
- Membatalkan pesanan sesuai aturan akses dan status yang diizinkan.
- Menambahkan jadwal ke kalender perangkat dan menjadwalkan pengingat sebelum layanan.
- Menerima notifikasi ketika status booking berubah, jika izin dan registrasi perangkat tersedia.

### Cleaner

- Mendaftar sebagai calon cleaner dan mengikuti proses verifikasi sebelum mendapatkan akses cleaner.
- Melihat profil pekerjaan, ketersediaan, dan daftar tugas yang ditugaskan.
- Mengatur ketersediaan untuk menerima pemesanan.
- Mengonfirmasi, membatalkan, atau menyelesaikan pesanan sesuai aturan transisi status.
- Memantau perubahan booking secara Realtime.

## Alur Aplikasi

```mermaid
flowchart TD
    A[Registrasi / Login] --> B{Peran akun terverifikasi}
    B -->|Customer| C[Dashboard customer]
    B -->|Cleaner| D[Dashboard cleaner]
    C --> E[Pilih layanan dan cleaner]
    E --> F[Isi alamat dan jadwal]
    F --> G[Tinjau dan konfirmasi booking]
    G --> H{Jadwal tersedia?}
    H -->|Tidak| F
    H -->|Ya| I[Booking pending]
    I --> D
    D --> J[Konfirmasi pesanan]
    J --> K[Booking confirmed]
    K --> L[Selesaikan pekerjaan]
    L --> M[Booking completed]
    I -->|Pembatalan sesuai hak akses| N[Booking cancelled]
    K -->|Pembatalan sesuai hak akses| N
```

Akun calon cleaner tidak mendapatkan role cleaner hanya karena memilih opsi tersebut pada registrasi. Permohonan verifikasi disimpan di backend, kemudian diproses oleh pengelola yang berwenang. Setelah role disetujui, autentikasi dan pembatasan navigasi membaca peran dari database, bukan dari input yang dikendalikan pengguna.

## Teknologi dan Arsitektur

- **Frontend:** React Native, TypeScript, Expo Router, React Hooks dan Context API.
- **Database dan autentikasi:** Supabase PostgreSQL, Supabase Auth, Row Level Security (RLS).
- **Penyimpanan sesi:** Expo SecureStore.
- **Akses perangkat:** Expo Calendar, Expo Location (pengambilan lokasi/alamat pada alur pemesanan), serta Expo Notifications.
- **Sinkronisasi:** Supabase Realtime untuk perubahan booking.
- **Notifikasi:** Expo Notifications, Expo Push Service, Firebase Cloud Messaging (FCM), Supabase Database Webhook dan Edge Function `send-booking-notification`.
- **Distribusi:** Expo Application Services (EAS Build) dengan profil `preview` untuk APK standalone.

### Struktur File Utama

Struktur berikut menampilkan file inti saja ya

```text
SapuJagatApp/
├── assets/images/
│   └── sapujagat-logo.png          
├── lib/
│   └── supabase.ts                 
├── src/
│   ├── app/
│   │   ├── _layout.tsx            
│   │   ├── index.tsx              
│   │   ├── dashboard/index.tsx    
│   │   ├── cleaner-info/index.tsx 
│   │   └── konfirmasi-penyewaan/index.tsx
│   ├── context/
│   │   ├── AuthContext.tsx
│   │   ├── HomeBookingContext.tsx
│   │   └── ThemeContext.tsx
│   ├── hooks/
│   │   ├── useLoginLogic.ts
│   │   ├── useDeviceAccess.ts
│   │   └── useNotificationLogic.ts
│   ├── services/
│   │   ├── dashboardService.ts
│   │   ├── homeBookingService.ts
│   │   └── pushRegistrationService.ts
│   └── styles/
├── types/database.ts
├── app.json
├── eas.json
├── package.json
└── README.md
```

### Database dan Keamanan

| Entitas | Peran |
| --- | --- |
| `profiles` | Data profil dan role pengguna |
| `services` | Katalog, tarif, durasi, dan status aktif layanan |
| `cleaners` | Identitas petugas, rating, dan ketersediaan |
| `bookings` | Relasi customer, layanan, cleaner, alamat, jadwal, harga dan status |
| `cleaner_applications` | Pengajuan serta status verifikasi cleaner |

Selain tabel di atas, backend menggunakan penyimpanan token perangkat dan pencatatan pengiriman notifikasi untuk mendukung push notification.

Untuk push notification, registrasi perangkat dilakukan setelah sesi dan profil pengguna tersedia. Webhook database meneruskan perubahan booking ke Edge Function; fungsi tersebut mengirim notifikasi melalui Expo Push Service ke perangkat yang terdaftar. Pengiriman remote bergantung pada jaringan, izin notifikasi, token yang valid, dan credential FCM; status pengiriman dapat diperiksa melalui log backend.

## Get Started 

### 1. Prasyarat

- Node.js dan npm yang kompatibel dengan Expo SDK yang digunakan.
- Akun Expo yang memiliki akses ke project `@the-sigmas/demo`.
- Backend Supabase yang telah dikonfigurasi beserta tabel, constraint, RLS, dan integrasi notifikasi.
- Android development build apabila menguji native module dan notifikasi remote.

### 2. Install dependencies

```bash
npm install
```

### 3. Konfigurasi Environment

Buat file `.env` pada root project dan gunakan nilai dari project Supabase yang sah.

```env
EXPO_PUBLIC_SUPABASE_URL=https://YOUR-PROJECT.supabase.co
EXPO_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
```

Gunakan anon key/publishable key client sesuai konfigurasi Supabase. Jangan menggunakan `service_role` atau credential server di aplikasi. Variable `EXPO_PUBLIC_*` akan tertanam pada JavaScript client, sehingga keamanan data harus ditegakkan di backend (RLS dan validasi database). Jangan commit file `.env` maupun private key ke GitHub.

### 4. Jalankan Development Build

Jika development APK yang kompatibel sudah terpasang:

```bash
npx expo start --dev-client 
```

Scan QR Code atau buka URL development server dari development client. Jalankan Metro selama proses pengembangan. Untuk membangun ulang development APK ketika konfigurasi native/dependency native berubah:

```bash
eas build --platform android --profile development
```

## Build Standalone APK dengan EAS

Standalone APK dapat diinstal dan dijalankan tanpa Expo Go, development client atau Metro. Aplikasi tetap memerlukan internet untuk layanan Supabase dan notifikasi remote.

![alt text](image.png)

https://expo.dev/accounts/the-sigmas/projects/demo/builds/16d318c1-4af9-4588-824a-9205384d05a8

## Pengujian Akhir 

| Skenario | Hasil yang diharapkan |
| --- | --- |
| Instalasi dan cold start | Nama, ikon, serta splash screen benar; APK dibuka tanpa server Metro. |
| Sebelum login | Halaman autentikasi tampil; halaman yang memerlukan sesi tidak dapat diakses. |
| Login customer/cleaner | Dashboard sesuai role dan sesi berhasil dipulihkan setelah restart. |
| Registrasi calon cleaner | Pengajuan tercatat; akses cleaner tidak diberikan sebelum verifikasi. |
| Katalog dan pencarian cleaner | Data tampil, pencarian berfungsi, daftar lengkap dapat dibuka melalui Lihat semua. |
| Booking pada jadwal tersedia | Data pesanan tersimpan sebagai `pending` dan dapat dilihat pada akun yang berwenang. |
| Booking dengan waktu yang bentrok | Database menolak bentrok dan UI menampilkan pesan jadwal tidak tersedia. |
| Konfirmasi, pembatalan, penyelesaian | Status berubah sesuai hak akses dan aturan transisi yang berlaku. |
| Perubahan status secara Realtime | Dashboard pengguna terkait menerima pembaruan data. |
| Lokal, kalender, dan pengingat | Notifikasi/pengingat lokal dan event kalender berfungsi dengan izin perangkat. |
| Push notification remote | Perangkat terdaftar menerima pemberitahuan perubahan booking jika konfigurasi dan jaringan memungkinkan. |
| Restart dan resume | Data tetap tersimpan, sesi valid dipulihkan, dan loading tidak berlangsung tanpa batas. |
| Dark mode dan keyboard | Tampilan tetap terbaca serta form dapat digunakan. |
| Logout dan kontrol akses | Sesi lokal dihapus, kembali ke login, dan akses data tetap dibatasi berdasarkan role. |

## Referensi

- [Expo Documentation](https://docs.expo.dev/)
- [Expo Build / EAS](https://docs.expo.dev/build/)
- [Build APK untuk Android](https://docs.expo.dev/build-reference/apk/)
- [EAS Environment Variables](https://docs.expo.dev/eas/environment-variables/)
- [Expo Push Notifications](https://docs.expo.dev/push-notifications/push-notifications-setup/)
- [Supabase Documentation](https://supabase.com/docs)
- [Dashboard EAS SapuJagat (`@the-sigmas/demo`)](https://expo.dev/accounts/the-sigmas/projects/demo)
