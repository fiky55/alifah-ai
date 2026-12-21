# ALIFAH AI — patch untuk repository fiky55/ai.ae

Paket ini ditujukan untuk folder aplikasi yang sudah ada:
`project-bolt-sb1-7oatrqta-supabase-configured/project/`

## Isi
- Next.js App Router, TypeScript, tampilan dark responsif.
- Chat AI melalui Supabase Edge Function `alifah-ai` dan Gemini 2.5 Flash.
- Generate gambar melalui `gemini-2.5-flash-image`.
- Jalur video Veo 3.1 (memerlukan akses model/kuota Google yang sesuai).
- Riwayat chat disimpan lokal di browser perangkat.

## Environment variable frontend
Buat `.env.local` (lokal) atau isi di Vercel:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` (anon legacy key atau publishable key)

Jangan pernah memasukkan Gemini API key ke frontend, GitHub, atau variabel `NEXT_PUBLIC_`.

## Pasang Edge Function
Dari root aplikasi:
```bash
supabase login
supabase link --project-ref jbibedumvkskvzsdkdke
supabase secrets set GEMINI_API_KEY=ISI_GEMINI_API_KEY
supabase functions deploy alifah-ai --no-verify-jwt
```

Atau buat function bernama `alifah-ai` di Dashboard > Edge Functions dan salin isi
`supabase/functions/alifah-ai/index.ts`. Atur secret `GEMINI_API_KEY` di
Edge Functions > Secrets. Konfigurasi function ini menggunakan `verify_jwt = false`
agar invoke anonim bisa berjalan; karena itu tambahkan rate limit / autentikasi
sebelum membuka aplikasi ke publik.

## Pasang di GitHub
Ekstrak isi ZIP ini. Salin folder dan file ke dalam folder aplikasi `project/`
yang sudah ada, gabungkan folder `app`, `lib`, `supabase`, dan file konfigurasi.
Jangan unggah `.env.local`.

Commit perubahan ke branch `main`.

## Vercel
Project Settings > General > Root Directory:
`project-bolt-sb1-7oatrqta-supabase-configured/project`
(cek kembali path ini sesuai isi repository).
Tambahkan dua environment variable frontend di atas untuk Production, Preview,
dan Development. Setelah menyimpan, lakukan Redeploy.

## Catatan fitur video
Video memakai endpoint Veo 3.1. Akses model, ketersediaan regional, kuota,
dan billing mengikuti akun Google AI/Cloud. Bila endpoint/model belum tersedia
untuk API key akun Anda, fungsi akan mengembalikan pesan error dari Google.
Ukuran video dalam respons base64 dapat besar; untuk penggunaan publik sebaiknya
simpan hasil ke Supabase Storage dan gunakan URL bertanda tangan, bukan localStorage.

## Tes
1. Buka website dan kirim pesan: `Halo, siapa namamu?`
2. Tab Generate Foto: `Seekor kucing oren di taman, gaya fotografi realistis`.
3. Tab Generate Video: mulai permintaan, lalu klik Periksa status video.
4. Jika gagal, periksa Supabase > Edge Functions > alifah-ai > Logs.
