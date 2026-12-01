-- =====================================================================
-- 송호고 도쿄 국제교류 2026 - Supabase 초기 설정 SQL
-- Supabase 대시보드 → SQL Editor → New query → 전체 붙여넣기 → Run
-- (여러 번 실행해도 안전하도록 작성됨)
-- =====================================================================

-- 0) 비밀번호 해시용 확장
create extension if not exists pgcrypto with schema extensions;

-- 1) 게시물 테이블 (누구나 읽기 가능, 쓰기는 아래 함수로만)
create table if not exists public.posts (
  id            uuid primary key default gen_random_uuid(),
  activity_id   smallint not null check (activity_id between 1 and 7),
  student_no    text not null check (student_no ~ '^[0-9]{1,10}$'),
  student_name  text not null check (char_length(student_name) between 1 and 20),
  content       text not null check (char_length(content) between 1 and 1000),
  image_url     text not null,
  image_path    text not null,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  -- 같은 세부 일정에 같은 학번은 1개만
  constraint posts_one_per_student unique (activity_id, student_no)
);

-- 2) 학생 4자리 비밀번호(해시) — 외부에서 절대 읽을 수 없음
create table if not exists public.post_secrets (
  post_id  uuid primary key references public.posts(id) on delete cascade,
  pin_hash text not null
);

-- 3) 앱 설정 (교사 비밀번호 해시)
create table if not exists public.app_settings (
  key   text primary key,
  value text not null
);

insert into public.app_settings (key, value)
values ('teacher_pw_hash', extensions.crypt('0000', extensions.gen_salt('bf')))
on conflict (key) do nothing;

-- 4) RLS: posts 는 읽기만 공개, 나머지 테이블은 완전 비공개
alter table public.posts        enable row level security;
alter table public.post_secrets enable row level security;
alter table public.app_settings enable row level security;

drop policy if exists "posts_public_read" on public.posts;
create policy "posts_public_read" on public.posts
  for select to anon, authenticated using (true);

grant select on public.posts to anon, authenticated;
revoke insert, update, delete on public.posts from anon, authenticated;
revoke all on public.post_secrets from anon, authenticated;
revoke all on public.app_settings from anon, authenticated;

-- 5) 함수들 (security definer: 비밀번호 확인 후에만 쓰기 허용)
create or replace function public.create_post(
  p_activity_id  integer,
  p_student_no   text,
  p_student_name text,
  p_pin          text,
  p_content      text,
  p_image_url    text,
  p_image_path   text
) returns public.posts
language plpgsql security definer set search_path = ''
as $$
declare v_post public.posts;
begin
  if p_pin is null or p_pin !~ '^[0-9]{4}$' then raise exception 'INVALID_PIN'; end if;
  if p_image_path is null or p_image_path !~ '^activity-[1-7]/'
     or p_image_url not like '%/storage/v1/object/public/trip-photos/%' then
    raise exception 'PHOTO_REQUIRED';
  end if;

  insert into public.posts (activity_id, student_no, student_name, content, image_url, image_path)
  values (p_activity_id, btrim(p_student_no), btrim(p_student_name), btrim(p_content), p_image_url, p_image_path)
  returning * into v_post;

  insert into public.post_secrets (post_id, pin_hash)
  values (v_post.id, extensions.crypt(p_pin, extensions.gen_salt('bf')));

  return v_post;
exception
  when unique_violation then raise exception 'DUPLICATE';
end;
$$;

create or replace function public.check_post_pin(p_id uuid, p_pin text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.post_secrets s
    where s.post_id = p_id and s.pin_hash = extensions.crypt(p_pin, s.pin_hash)
  );
$$;

create or replace function public.update_post(
  p_id         uuid,
  p_pin        text,
  p_content    text,
  p_image_url  text default null,
  p_image_path text default null
) returns public.posts
language plpgsql security definer set search_path = ''
as $$
declare v_post public.posts;
begin
  if not public.check_post_pin(p_id, p_pin) then raise exception 'WRONG_PIN'; end if;
  if p_image_path is not null and (p_image_path !~ '^activity-[1-7]/'
     or p_image_url not like '%/storage/v1/object/public/trip-photos/%') then
    raise exception 'PHOTO_REQUIRED';
  end if;

  update public.posts set
    content    = btrim(p_content),
    image_url  = coalesce(p_image_url, image_url),
    image_path = coalesce(p_image_path, image_path),
    updated_at = now()
  where id = p_id
  returning * into v_post;

  return v_post;
end;
$$;

create or replace function public.delete_post(p_id uuid, p_pin text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.check_post_pin(p_id, p_pin) then raise exception 'WRONG_PIN'; end if;
  delete from public.posts where id = p_id;
end;
$$;

create or replace function public.verify_teacher(p_password text)
returns boolean
language sql stable security definer set search_path = ''
as $$
  select exists (
    select 1 from public.app_settings
    where key = 'teacher_pw_hash' and value = extensions.crypt(p_password, value)
  );
$$;

create or replace function public.teacher_delete_post(p_id uuid, p_password text)
returns void
language plpgsql security definer set search_path = ''
as $$
begin
  if not public.verify_teacher(p_password) then raise exception 'WRONG_TEACHER_PW'; end if;
  delete from public.posts where id = p_id;
end;
$$;

grant execute on function public.create_post(integer, text, text, text, text, text, text) to anon, authenticated;
grant execute on function public.check_post_pin(uuid, text)                         to anon, authenticated;
grant execute on function public.update_post(uuid, text, text, text, text)          to anon, authenticated;
grant execute on function public.delete_post(uuid, text)                            to anon, authenticated;
grant execute on function public.verify_teacher(text)                               to anon, authenticated;
grant execute on function public.teacher_delete_post(uuid, text)                    to anon, authenticated;

-- 6) Storage 버킷: 공개 읽기 + 업로드 허용 (파일당 1MB, 이미지 형식만)
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('trip-photos', 'trip-photos', true, 1048576, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
  set public = excluded.public,
      file_size_limit = excluded.file_size_limit,
      allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "trip_photos_public_read" on storage.objects;
create policy "trip_photos_public_read" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'trip-photos');

drop policy if exists "trip_photos_upload" on storage.objects;
create policy "trip_photos_upload" on storage.objects
  for insert to anon, authenticated
  with check (bucket_id = 'trip-photos' and (storage.foldername(name))[1] ~ '^activity-[1-7]$');

-- 7) API 스키마 새로고침
notify pgrst, 'reload schema';

-- ---------------------------------------------------------------------
-- [참고] 교사 비밀번호 변경 (0000 → 원하는 값). 아래 한 줄만 따로 실행:
-- update public.app_settings set value = extensions.crypt('새비밀번호', extensions.gen_salt('bf')) where key = 'teacher_pw_hash';
-- ---------------------------------------------------------------------
