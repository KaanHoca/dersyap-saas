-- =============================================================================
-- DersYap — Veli araması
-- =============================================================================
-- search_students ile aynı mantık: aksan duyarsız isim + telefon, bağlı öğrenci
-- sayısı ve adlarıyla.
-- =============================================================================

create or replace function public.search_guardians(
  p_tenant_id uuid,
  p_query     text default null,
  p_limit     integer default 25,
  p_offset    integer default 0
)
returns table (
  id             uuid,
  full_name      text,
  first_name     text,
  last_name      text,
  phone          text,
  email          text,
  occupation     text,
  student_count  bigint,
  student_names  text,
  total_count    bigint
)
language sql stable security invoker set search_path = ''
as $$
  with filtered as (
    select g.*
    from public.guardians g
    where g.tenant_id = p_tenant_id
      and g.deleted_at is null
      and (
        p_query is null
        or length(trim(p_query)) = 0
        or public.normalize_search_text(g.full_name)
             like '%' || public.normalize_search_text(trim(p_query)) || '%'
        or (g.phone is not null and regexp_replace(g.phone, '[^0-9]', '', 'g')
              like '%' || regexp_replace(trim(p_query), '[^0-9]', '', 'g') || '%'
            and regexp_replace(trim(p_query), '[^0-9]', '', 'g') <> '')
      )
  ),
  counted as (select count(*) as total from filtered)
  select
    f.id, f.full_name, f.first_name, f.last_name, f.phone, f.email, f.occupation,
    (select count(*) from public.student_guardians sg where sg.guardian_id = f.id) as student_count,
    (select string_agg(s.full_name, ', ' order by sg.is_primary desc, s.full_name)
       from public.student_guardians sg
       join public.students s on s.id = sg.student_id and s.deleted_at is null
       where sg.guardian_id = f.id) as student_names,
    counted.total as total_count
  from filtered f
  cross join counted
  order by f.full_name
  limit least(coalesce(p_limit, 25), 100)
  offset greatest(coalesce(p_offset, 0), 0);
$$;
comment on function public.search_guardians(uuid, text, integer, integer) is
  'Veli listesi: aksan duyarsız isim/telefon araması, bağlı öğrenci sayısı ve adları.';

grant execute on function public.search_guardians(uuid, text, integer, integer) to authenticated;
