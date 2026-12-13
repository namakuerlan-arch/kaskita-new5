# KasKita (Next.js + Supabase, deploy ke Vercel)
1. Supabase: buat project → SQL Editor → jalankan `supabase/schema.sql`. (Opsional: Auth → matikan "Confirm email" untuk uji cepat.)
2. Salin URL & anon key (Project Settings → API) ke `.env.local` (lihat `.env.example`).
3. Lokal: `npm install && npm run dev`.
4. Vercel: push ke GitHub → Import project di Vercel → isi 2 env var di atas → Deploy.
