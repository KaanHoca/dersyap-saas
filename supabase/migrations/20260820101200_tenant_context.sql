-- =============================================================================
-- DersYap — Kiracı bağlamı
-- =============================================================================
-- Panelin her sayfası şunları bilmek zorunda: hangi kurumdayız, kullanıcının
-- rolleri ne, hangi izinleri var, hangi modüller açık, arayüzde hangi
-- terminoloji kullanılacak. Bunları ayrı ayrı sorgulamak her sayfa yüklemesinde
-- beş ayrı gidiş-dönüş demek. Tek çağrıda toplanıyor.
-- =============================================================================

create or replace function public.get_tenant_context(p_slug text)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  -- security invoker: RLS devrede. Kullanıcı üye değilse tenants satırını
  -- göremez ve fonksiyon null döner.
  select jsonb_build_object(
    'tenant', jsonb_build_object(
      'id', t.id,
      'slug', t.slug,
      'name', t.name,
      'tenant_type', t.tenant_type,
      'logo_url', t.logo_url,
      'timezone', t.timezone,
      'locale', t.locale,
      'currency', t.currency,
      'status', t.status,
      'trial_ends_at', t.trial_ends_at,
      -- Kalan deneme günü burada hesaplanıyor: istemci saati güvenilmez ve
      -- kullanıcının makine saati geri alındığında süre uzatılmış görünürdü.
      'trial_days_left', case
        when t.trial_ends_at is null then null
        else greatest(0, ceil(extract(epoch from (t.trial_ends_at - now())) / 86400))::int
      end,
      'settings', t.settings
    ),
    'terminology', coalesce(tt.terminology, '{}'::jsonb),
    'membership', jsonb_build_object(
      'id', m.id,
      'branch_id', m.branch_id,
      'member_type', m.member_type,
      'title', m.title
    ),
    'roles', coalesce((
      select jsonb_agg(jsonb_build_object('code', r.code, 'name', r.name, 'grants_all', r.grants_all)
                       order by r.sort_order)
      from public.membership_roles mr
      join public.roles r on r.id = mr.role_id
      where mr.membership_id = m.id
    ), '[]'::jsonb),
    -- grants_all taşıyan bir rol varsa tüm izinler döner; aksi halde rollerin
    -- izinlerinin birleşimi.
    'permissions', coalesce((
      select jsonb_agg(distinct p.code)
      from public.permissions p
      where exists (
        select 1
        from public.membership_roles mr
        join public.roles r on r.id = mr.role_id
        left join public.role_permissions rp
          on rp.role_id = r.id and rp.permission_code = p.code
        where mr.membership_id = m.id
          and (r.grants_all or rp.permission_code is not null)
      )
    ), '[]'::jsonb),
    'modules', coalesce((
      select jsonb_agg(jsonb_build_object(
               'code', mo.code,
               'name', mo.name,
               'icon', mo.icon,
               'base_route', mo.base_route,
               'category', mo.category,
               'settings', tm.settings
             ) order by mo.sort_order)
      from public.tenant_modules tm
      join public.modules mo on mo.code = tm.module_code
      where tm.tenant_id = t.id and tm.is_enabled and mo.is_active
    ), '[]'::jsonb)
  )
  from public.tenants t
  join public.memberships m
    on m.tenant_id = t.id
   and m.user_id = (select auth.uid())
   and m.status = 'active'
  left join public.tenant_types tt on tt.code = t.tenant_type
  where t.slug = p_slug
    and t.deleted_at is null;
$$;

comment on function public.get_tenant_context(text) is
  'Panel için kurum, üyelik, roller, izinler, açık modüller ve terminolojiyi tek çağrıda döndürür.';

grant execute on function public.get_tenant_context(text) to authenticated;

-- -----------------------------------------------------------------------------
-- Kullanıcının kurumları
-- -----------------------------------------------------------------------------
-- Girişten sonra kurum seçim ekranı ve kurum değiştirici bunu kullanır.
create or replace function public.get_my_tenants()
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
  select coalesce(
    jsonb_agg(jsonb_build_object(
      'id', t.id,
      'slug', t.slug,
      'name', t.name,
      'logo_url', t.logo_url,
      'tenant_type', t.tenant_type,
      'status', t.status,
      'member_type', m.member_type,
      'title', m.title
    ) order by t.name),
    '[]'::jsonb
  )
  from public.memberships m
  join public.tenants t on t.id = m.tenant_id
  where m.user_id = (select auth.uid())
    and m.status = 'active'
    and t.deleted_at is null;
$$;

grant execute on function public.get_my_tenants() to authenticated;
