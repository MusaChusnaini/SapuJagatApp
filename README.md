# SapuJagatApp 👋

Project [Expo](https://expo.dev) (React Native + TypeScript) untuk aplikasi **SapuJagat**, sudah dikonfigurasi dengan **EAS Build** untuk platform Android (`@musachusnaini/demo`).

## 🚀 Get Started (Development Lokal)

1. **Install dependencies**

   ```bash
   npm install
   ```

2. **Pastikan file `.env` sudah tersedia**

   Project ini menggunakan environment variable berikut:
   - `EXPO_PUBLIC_SUPABASE_URL`
   - `EXPO_PUBLIC_SUPABASE_ANON_KEY`

3. **Jalankan aplikasi**

   ```bash
   npx expo start
   ```

   Di output terminal, kamu bisa memilih untuk membuka aplikasi di:
   - [Development build](https://docs.expo.dev/develop/development-builds/introduction/) _(direkomendasikan untuk fitur native seperti push notification Android)_
   - [Android emulator](https://docs.expo.dev/workflow/android-studio-emulator/)
   - [Expo Go](https://expo.dev/go) _(terbatas untuk fitur tanpa konfigurasi native khusus)_

---

## 📱 Panduan Build Android dengan EAS

Langkah-langkah di bawah disusun berdasarkan alur build project **SapuJagatApp** hingga berhasil (`Build finished`).

### 1. Generate Folder Native Android (Prebuild)

Jalankan perintah berikut untuk membersihkan dan membuat ulang direktori native `android/`:

```bash
npx expo prebuild
```

Perintah ini otomatis memuat `.env` (`EXPO_PUBLIC_SUPABASE_ANON_KEY` dan `EXPO_PUBLIC_SUPABASE_URL`) serta menyiapkan file native Android.

### 2. Konfigurasi EAS Build

Hubungkan project lokal ke akun Expo/EAS dan buat file `eas.json`:

```bash
eas build:configure
```

Saat proses interaktif muncul:

- Pilih akun pemilik project (contoh: `musachusnaini`)
- Pilih **yes** untuk membuat dan menautkan project di EAS (`@musachusnaini/demo`)
- Pilih platform: **Android**

Setelah selesai, `eas.json` akan terbuat otomatis dan project lokal terhubung ke EAS Project ID `3112f8f6-ba24-4c4b-847c-e3280706265a`.

### 3. Install `expo-dev-client` (jika belum ada)

Untuk profile `development`, EAS membutuhkan `expo-dev-client`. Kamu bisa menginstalnya langsung:

```bash
npx expo install expo-dev-client
```

_(Jika belum terpasang saat menjalankan `eas build`, EAS CLI juga akan menawarkan instalasi otomatis — cukup pilih **yes**.)_

### 4. Jalankan Build Android (Development Profile)

```bash
eas build --profile development --platform android
```

Pada build pertama:

- `versionCode` akan diinisialisasi otomatis mulai dari `1`.
- Saat ditanya **Generate a new Android Keystore?**, pilih **yes** agar EAS membuat dan mengelola keystore Android di server Expo.
- Tunggu hingga proses kompresi, upload, dan Gradle build selesai (`✔ Build finished`).

### 5. Troubleshooting (Jika Gradle Build Gagal)

Jika muncul pesan seperti:

> `Gradle build failed with unknown error. See logs for the "Run gradlew" phase for more information.`

1. Buka link log build yang ditampilkan di terminal (bagian `#run-gradlew`).
2. Periksa error spesifiknya (umumnya terkait dependency native yang baru dipasang, versi SDK, atau konfigurasi Android).
3. Setelah diperbaiki (atau jika hanya kendala sementara di runner), jalankan ulang perintah build:

   ```bash
   eas build --profile development --platform android
   ```

> **Catatan Environment Variables:**
> Pada log build terlihat pesan _"No environment variables with visibility 'Plain text' and 'Sensitive' found for the 'development' environment on EAS."_ Jika nanti aplikasi di perangkat membutuhkan variabel `.env` saat runtime build, tambahkan `EXPO_PUBLIC_SUPABASE_URL` dan `EXPO_PUBLIC_SUPABASE_ANON_KEY` melalui dashboard **EAS Environment Variables** atau `eas env:create`.

---

## 🛠️ Referensi Tambahan

- [Expo Documentation](https://docs.expo.dev/)
- [EAS Build Documentation](https://docs.expo.dev/build/introduction/)
- [EAS Environment Variables](https://docs.expo.dev/eas/environment-variables/#setting-the-environment-for-your-builds)
- [EAS Dashboard Project (`@musachusnaini/demo`)](https://expo.dev/accounts/musachusnaini/projects/demo)
