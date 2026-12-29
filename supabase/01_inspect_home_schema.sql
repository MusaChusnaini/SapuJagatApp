-- READ ONLY: jalankan terlebih dahulu di Supabase SQL Editor.
-- 1. Tipe, default, dan nullable kolom.
select table_name, column_name, data_type, udt_name, is_nullable, column_default
from information_schema.columns
where table_schema = 'public'
  and table_name in ('profiles', 'cleaners', 'services', 'bookings')
order by table_name, ordinal_position;

-- 2. Constraint dan foreign key yang sudah ada.
select c.conrelid::regclass as table_name, c.conname, pg_get_constraintdef(c.oid) as definition
from pg_constraint c
join pg_class t on t.oid = c.conrelid
join pg_namespace n on n.oid = t.relnamespace
where n.nspname = 'public'
  and t.relname in ('profiles', 'cleaners', 'services', 'bookings')
order by table_name, c.conname;

-- 3. Row Level Security.
select tablename, rowsecurity
from pg_tables
where schemaname = 'public'
  and tablename in ('profiles', 'cleaners', 'services', 'bookings');

select tablename, policyname, permissive, roles, cmd, qual, with_check
from pg_policies
where schemaname = 'public'
  and tablename in ('profiles', 'cleaners', 'services', 'bookings')
order by tablename, policyname;

-- 4. Katalog layanan saat ini (tidak membaca alamat pelanggan).
select id, name, description, price, duration_minutes, is_active
from public.services
order by name;
