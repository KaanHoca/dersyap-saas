-- =============================================================================
-- DersYap — Öğrenci arama
-- =============================================================================
-- Neden ayrı bir fonksiyon: PostgREST üzerinden `ilike` ile arama yapmak
-- Türkçe'de kırılıyor. Sekreterin "sukru" yazması, "Şükrü Yılmaz" kaydını
-- bulmalı; ham ilike bunu yapamaz. normalize_search_text() üzerine kurulu
-- trigram indeksi hem aksan farkını hem yazım hatasını tolere ediyor.
--
-- security invoker: RLS devrede kalır, kullanıcı yalnızca yetkili olduğu
-- kurumun öğrencilerini görür.
-- =============================================================================

create or replace function public.search_students(
  p_tenant_id uuid,
  p_query     text default null,
  p_status    text default null,
  p_branch_id uuid default null,
  p_limit     integer default 25,
  p_offset    integer default 0
)
returns table (
  id            uuid,
  student_no    text,
  first_name    text,
  last_name     text,
  full_name     text,
  phone         text,
  email         text,
  status        text,
  grade_level   text,
  school_name   text,
  photo_url     text,
  branch_id     uuid,
  branch_name   text,
  enrolled_at   date,
  guardian_name text,
  guardian_phone text,
  group_count   bigint,
  total_count   bigint
)
language sql
stable
security invoker
set search_path = ''
as $$
  with filtered as (
    select s.*
    from public.students s
    where s.tenant_id = p_tenant_id
      and s.deleted_at is null
      and (p_status is null or s.status = p_status)
      and (p_branch_id is null or s.branch_id = p_branch_id)
      and (
        p_query is null
        or length(trim(p_query)) = 0
        or public.normalize_search_text(s.full_name)
             like '%' || public.normalize_search_text(trim(p_query)) || '%'
        -- Telefonda arama yaparken kullanıcı boşluk ve parantez kullanabilir;
        -- her iki taraftan da rakam dışı karakterler temizleniyor.
        or (s.phone is not null and regexp_replace(s.phone, '[^0-9]', '', 'g')
              like '%' || regexp_replace(trim(p_query), '[^0-9]', '', 'g') || '%'
            and regexp_replace(trim(p_query), '[^0-9]', '', 'g') <> '')
        or (s.student_no is not null and s.student_no = trim(p_query))
      )
  ),
  counted as (
    select count(*) as total from filtered
  )
  select
    f.id,
    f.student_no,
    f.first_name,
    f.last_name,
    f.full_name,
    f.phone,
    f.email,
    f.status,
    f.grade_level,
    f.school_name,
    f.photo_url,
    f.branch_id,
    b.name as branch_name,
    f.enrolled_at,
    -- Birincil veli: listede "kimi arayacağım" sorusunun cevabı.
    g.full_name as guardian_name,
    g.phone as guardian_phone,
    (select count(*) from public.enrollments e
      where e.student_id = f.id and e.status = 'active') as group_count,
    counted.total as total_count
  from filtered f
  cross join counted
  left join public.branches b on b.id = f.branch_id
  left join public.student_guardians sg
    on sg.student_id = f.id and sg.is_primary
  left join public.guardians g on g.id = sg.guardian_id
  order by f.full_name
  limit least(coalesce(p_limit, 25), 100)
  offset greatest(coalesce(p_offset, 0), 0);
$$;

comment on function public.search_students(uuid, text, text, uuid, integer, integer) is
  'Öğrenci listesi: aksan duyarsız isim, telefon ve numara araması, birincil veli ve grup sayısıyla.';

grant execute on function public.search_students(uuid, text, text, uuid, integer, integer) to authenticated;
