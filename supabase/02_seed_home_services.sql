-- Jalankan HANYA setelah hasil 01_inspect_home_schema.sql sesuai.
-- Asumsi: services.id dan created_at memiliki default; kolom
-- name, description, price, duration_minutes, is_active tersedia.
-- Harga dan durasi adalah contoh untuk UAP. Sesuaikan sebelum eksekusi.
-- Tidak menghapus layanan lama, tidak mengubah harga pesanan lama.
begin;

insert into public.services (name, description, price, duration_minutes, is_active)
select v.name, v.description, v.price, v.duration_minutes, true
from (values
  ('Pembersihan Rumah Rutin', 'Sapu, pel dan pembersihan permukaan sesuai area yang disepakati.', 50000, 60),
  ('Pembersihan Kamar Mandi', 'Pembersihan lantai, kloset, wastafel dan area kamar mandi.', 60000, 60),
  ('Pembersihan Dapur', 'Pembersihan permukaan dapur, wastafel dan lantai.', 75000, 90),
  ('Deep Cleaning Rumah', 'Pembersihan lebih menyeluruh sesuai lingkup pemesanan dan durasi.', 150000, 180)
) as v(name, description, price, duration_minutes)
where not exists (
  select 1 from public.services s
  where lower(trim(s.name)) = lower(trim(v.name))
);

commit;

-- Verifikasi katalog.
select id, name, price, duration_minutes, is_active
from public.services
order by name;

-- Nonaktifkan layanan kantor hanya bila benar-benar tidak relevan,
-- setelah memilih ID persis dari hasil SELECT. Jangan hapus baris
-- karena bookings lama mungkin merujuk ke layanan tersebut.
-- Contoh (jangan jalankan sebelum mengganti ID):
-- update public.services set is_active = false where id = '<ID_LAYANAN_KANTOR>';
