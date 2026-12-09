-- =============================================================================
-- DersYap — Platform yönetimi: modül kataloğu, özellikler, sektör şablonları,
-- kurum bazında modül müdahalesi
-- =============================================================================
-- /yonetim panelinden (yalnız private.platform_admins):
--   * modüllerin adı/açıklaması, platformda açık/kapalı, eklenti, fiyat, planlar
--   * özelliklerin adı/açıklaması, açık/kapalı, yeni kurumda varsayılan, en düşük plan
--   * sektör şablonları: varsayılan modül/özellik/ayar ve terminoloji
--   * tek kurumda modül aç/kapa, özellik/ayar, hediye modül
--
-- Katalog okuma politikaları pasif kayıtları gizler (is_active); platform
-- yöneticisi için ayrıca tüm satırları gösteren politikalar eklenir. Yazma
-- yalnız aşağıdaki SECURITY DEFINER fonksiyonlarla; her biri yöneticiyi denetler
-- ve audit_logs'a yazar.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1) Platform yöneticisine okuma
-- -----------------------------------------------------------------------------
create policy modules_read_platform_admin on public.modules
  for select to authenticated using ((select private.is_platform_admin()));
create policy module_features_read_platform_admin on public.module_features
  for select to authenticated using ((select private.is_platform_admin()));
create policy plans_read_platform_admin on public.plans
  for select to authenticated using ((select private.is_platform_admin()));
create policy tenant_types_read_platform_admin on public.tenant_types
  for select to authenticated using ((select private.is_platform_admin()));
create policy tenant_modules_read_platform_admin on public.tenant_modules
  for select to authenticated using ((select private.is_platform_admin()));
create policy tenant_addons_read_platform_admin on public.tenant_addons
  for select to authenticated using ((select private.is_platform_admin()));

-- -----------------------------------------------------------------------------
-- 2) Hediye modül: eklenti kaydı, gelire sayılmaz
-- -----------------------------------------------------------------------------
alter table public.tenant_addons add column is_gift boolean not null default false;
comment on column public.tenant_addons.is_gift is
  'Platform yöneticisinin ücretsiz verdiği eklenti; aylık gelir (MRR) hesabına girmez.';

create or replace function public.admin_platform_summary()
returns json
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  result json;
begin
  if not private.is_platform_admin() then
    raise exception 'Yetkisiz erişim.' using errcode = '42501';
  end if;
  select json_build_object(
    'tenant_total', (select count(*) from public.tenants),
    'trial',        (select count(*) from public.tenants where status = 'trial'),
    'active',       (select count(*) from public.tenants where status = 'active'),
    'inactive',     (select count(*) from public.tenants where status in ('past_due','suspended','cancelled')),
    'mrr', (
      select coalesce(sum(
        coalesce(pl.monthly_price, 0)
        + coalesce((
            select sum(m.monthly_price)
            from public.tenant_addons ta
            join public.modules m on m.code = ta.module_code
            where ta.tenant_id = t.id and not ta.is_gift
          ), 0)
      ), 0)
      from public.tenants t
      left join public.plans pl on pl.code = t.plan_code
      where t.status = 'active'
    )
  ) into result;
  return result;
end;
$$;

-- -----------------------------------------------------------------------------
-- 3) Ortak yardımcılar
-- -----------------------------------------------------------------------------
create or replace function private.require_platform_admin()
returns void
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  if not private.is_platform_admin() then
    raise exception 'Bu işlem için yetkiniz yok.' using errcode = '42501';
  end if;
end;
$$;

create or replace function private.platform_audit(
  p_action      text,
  p_entity_type text,
  p_changes     jsonb,
  p_tenant_id   uuid default null
)
returns void
language sql
security definer
set search_path = ''
as $$
  insert into public.audit_logs (tenant_id, actor_user_id, action, entity_type, changes)
  values (p_tenant_id, (select auth.uid()), p_action, p_entity_type, p_changes);
$$;

revoke execute on function private.require_platform_admin() from public, anon;
revoke execute on function private.platform_audit(text, text, jsonb, uuid) from public, anon, authenticated;

-- -----------------------------------------------------------------------------
-- 4) Modül kataloğu
-- -----------------------------------------------------------------------------
create or replace function public.admin_update_module(
  p_code          text,
  p_name          text,
  p_description   text,
  p_is_active     boolean,
  p_is_addon      boolean,
  p_monthly_price numeric,
  p_sort_order    integer,
  p_plans         text[]
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_module  public.modules;
  v_engel   text;
  v_plans   text[] := coalesce(p_plans, '{}');
begin
  perform private.require_platform_admin();

  select * into v_module from public.modules where code = p_code;
  if v_module.code is null then
    raise exception 'Modül bulunamadı.' using errcode = '22023';
  end if;
  if p_name is null or length(trim(p_name)) not between 2 and 80 then
    raise exception 'Modül adı 2–80 karakter olmalı.' using errcode = '22023';
  end if;
  if length(coalesce(p_description, '')) > 500 then
    raise exception 'Açıklama en çok 500 karakter olabilir.' using errcode = '22023';
  end if;
  if p_monthly_price is null or p_monthly_price < 0 or p_monthly_price > 100000 then
    raise exception 'Fiyat 0–100.000 arasında olmalı.' using errcode = '22023';
  end if;
  if exists (select 1 from unnest(v_plans) p where p not in (select code from public.plans)) then
    raise exception 'Geçersiz plan.' using errcode = '22023';
  end if;

  if v_module.is_core then
    -- Çekirdek modül her kurumda açıktır: kapatılamaz, satılmaz, plana bağlanmaz.
    if not p_is_active or p_is_addon then
      raise exception 'Çekirdek modül kapatılamaz ya da eklenti yapılamaz.' using errcode = 'P0001';
    end if;
    v_plans := '{}';
  end if;

  if v_module.is_active and not p_is_active then
    select string_agg(m.name, ', ' order by m.sort_order) into v_engel
    from public.modules m
    where m.is_active and m.code <> p_code and p_code = any (m.depends_on);
    if v_engel is not null then
      raise exception 'Önce bu modüle bağlı modülleri kapatın: %', v_engel using errcode = 'P0001';
    end if;
  end if;

  if not v_module.is_active and p_is_active then
    select string_agg(m.name, ', ' order by m.sort_order) into v_engel
    from public.modules m
    where not m.is_active and m.code = any (v_module.depends_on);
    if v_engel is not null then
      raise exception 'Önce bu modülün gerektirdiği modülleri açın: %', v_engel using errcode = 'P0001';
    end if;
  end if;

  update public.modules
  set name = trim(p_name),
      description = nullif(trim(coalesce(p_description, '')), ''),
      is_active = p_is_active,
      is_addon = p_is_addon,
      monthly_price = p_monthly_price,
      sort_order = coalesce(p_sort_order, sort_order)
  where code = p_code;

  delete from public.plan_modules
  where module_code = p_code and not (plan_code = any (v_plans));
  insert into public.plan_modules (plan_code, module_code)
  select p, p_code from unnest(v_plans) p
  on conflict do nothing;

  perform private.platform_audit('module.updated', 'module', jsonb_build_object(
    'code', p_code,
    'before', jsonb_build_object('name', v_module.name, 'is_active', v_module.is_active,
                                 'is_addon', v_module.is_addon, 'monthly_price', v_module.monthly_price),
    'after', jsonb_build_object('name', trim(p_name), 'is_active', p_is_active, 'is_addon', p_is_addon,
                                'monthly_price', p_monthly_price, 'plans', to_jsonb(v_plans))));
end;
$$;

-- -----------------------------------------------------------------------------
-- 5) Özellikler
-- -----------------------------------------------------------------------------
create or replace function public.admin_update_feature(
  p_module          text,
  p_key             text,
  p_name            text,
  p_description     text,
  p_is_active       boolean,
  p_default_enabled boolean,
  p_min_plan        text,
  p_sort_order      integer
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_feature public.module_features;
  v_engel   text;
begin
  perform private.require_platform_admin();

  select * into v_feature from public.module_features where module_code = p_module and key = p_key;
  if v_feature.key is null then
    raise exception 'Özellik bulunamadı.' using errcode = '22023';
  end if;
  if p_name is null or length(trim(p_name)) not between 2 and 80 then
    raise exception 'Özellik adı 2–80 karakter olmalı.' using errcode = '22023';
  end if;
  if length(coalesce(p_description, '')) > 500 then
    raise exception 'Açıklama en çok 500 karakter olabilir.' using errcode = '22023';
  end if;
  if p_min_plan is not null and not exists (select 1 from public.plans where code = p_min_plan) then
    raise exception 'Geçersiz plan.' using errcode = '22023';
  end if;

  if v_feature.is_active and not p_is_active then
    select string_agg(f.name, ', ' order by f.sort_order) into v_engel
    from public.module_features f
    where f.is_active
      and not (f.module_code = p_module and f.key = p_key)
      and (p_module || '.' || p_key) = any (f.depends_on);
    if v_engel is not null then
      raise exception 'Önce bu özelliğe bağlı özellikleri kapatın: %', v_engel using errcode = 'P0001';
    end if;
  end if;

  update public.module_features
  set name = trim(p_name),
      description = nullif(trim(coalesce(p_description, '')), ''),
      is_active = p_is_active,
      default_enabled = p_default_enabled,
      min_plan = p_min_plan,
      sort_order = coalesce(p_sort_order, sort_order)
  where module_code = p_module and key = p_key;

  perform private.platform_audit('feature.updated', 'module_feature', jsonb_build_object(
    'code', p_module || '.' || p_key,
    'before', jsonb_build_object('name', v_feature.name, 'is_active', v_feature.is_active,
                                 'default_enabled', v_feature.default_enabled, 'min_plan', v_feature.min_plan),
    'after', jsonb_build_object('name', trim(p_name), 'is_active', p_is_active,
                                'default_enabled', p_default_enabled, 'min_plan', p_min_plan)));
end;
$$;

-- -----------------------------------------------------------------------------
-- 6) Sektör şablonları
-- -----------------------------------------------------------------------------
create or replace function public.admin_update_tenant_type(
  p_code             text,
  p_name             text,
  p_description      text,
  p_is_active        boolean,
  p_default_modules  text[],
  p_default_features jsonb,
  p_default_settings jsonb,
  p_terminology      jsonb
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_type      public.tenant_types;
  v_modules   text[];
  v_features  jsonb := '{}';
  v_settings  jsonb := '{}';
  v_terms     jsonb := '{}';
  v_mod       text;
  v_val       jsonb;
  v_key       text;
  v_flag      jsonb;
  v_clean     jsonb;
begin
  perform private.require_platform_admin();

  select * into v_type from public.tenant_types where code = p_code;
  if v_type.code is null then
    raise exception 'Sektör bulunamadı.' using errcode = '22023';
  end if;
  if p_name is null or length(trim(p_name)) not between 2 and 80 then
    raise exception 'Sektör adı 2–80 karakter olmalı.' using errcode = '22023';
  end if;
  if length(coalesce(p_description, '')) > 500 then
    raise exception 'Açıklama en çok 500 karakter olabilir.' using errcode = '22023';
  end if;
  if v_type.is_active and not p_is_active
     and not exists (select 1 from public.tenant_types where is_active and code <> p_code) then
    raise exception 'En az bir sektör açık kalmalı.' using errcode = 'P0001';
  end if;

  -- Modüller: var olanlar; çekirdek modüller her zaman eklenir.
  if exists (select 1 from unnest(coalesce(p_default_modules, '{}')) m
             where m not in (select code from public.modules)) then
    raise exception 'Geçersiz modül.' using errcode = '22023';
  end if;
  select array_agg(distinct x order by x) into v_modules
  from (
    select unnest(coalesce(p_default_modules, '{}')) as x
    union
    select code from public.modules where is_core
  ) s;

  -- Özellikler: { modül: { anahtar: true|false } }, yalnız seçili modüller ve
  -- katalogda var olan anahtarlar.
  if p_default_features is not null then
    if jsonb_typeof(p_default_features) <> 'object' then
      raise exception 'Geçersiz özellik şablonu.' using errcode = '22023';
    end if;
    for v_mod, v_val in select * from jsonb_each(p_default_features) loop
      continue when not (v_mod = any (v_modules)) or jsonb_typeof(v_val) <> 'object';
      v_clean := '{}';
      for v_key, v_flag in select * from jsonb_each(v_val) loop
        if jsonb_typeof(v_flag) <> 'boolean'
           or not exists (select 1 from public.module_features where module_code = v_mod and key = v_key) then
          raise exception 'Geçersiz özellik: %.%', v_mod, v_key using errcode = '22023';
        end if;
        v_clean := v_clean || jsonb_build_object(v_key, v_flag);
      end loop;
      if v_clean <> '{}' then
        v_features := v_features || jsonb_build_object(v_mod, v_clean);
      end if;
    end loop;
  end if;

  -- Ayarlar: { modül: {...} }; değerler uygulamada tanımlara göre normalize edilir.
  if p_default_settings is not null then
    if jsonb_typeof(p_default_settings) <> 'object' or length(p_default_settings::text) > 16000 then
      raise exception 'Geçersiz ayar şablonu.' using errcode = '22023';
    end if;
    for v_mod, v_val in select * from jsonb_each(p_default_settings) loop
      continue when not (v_mod = any (v_modules)) or jsonb_typeof(v_val) <> 'object' or v_val = '{}';
      v_settings := v_settings || jsonb_build_object(v_mod, v_val);
    end loop;
  end if;

  -- Terminoloji: bilinen anahtarlar, boş olmayan kısa metinler.
  if p_terminology is not null then
    if jsonb_typeof(p_terminology) <> 'object' then
      raise exception 'Geçersiz terminoloji.' using errcode = '22023';
    end if;
    for v_key, v_val in select * from jsonb_each(p_terminology) loop
      if v_key not in ('student', 'class_group', 'session', 'course', 'classroom', 'subject') then
        raise exception 'Bilinmeyen terim: %', v_key using errcode = '22023';
      end if;
      continue when jsonb_typeof(v_val) <> 'string' or length(trim(v_val #>> '{}')) = 0;
      if length(trim(v_val #>> '{}')) > 40 then
        raise exception 'Terimler en çok 40 karakter olabilir.' using errcode = '22023';
      end if;
      v_terms := v_terms || jsonb_build_object(v_key, trim(v_val #>> '{}'));
    end loop;
  end if;

  update public.tenant_types
  set name = trim(p_name),
      description = nullif(trim(coalesce(p_description, '')), ''),
      is_active = p_is_active,
      default_modules = v_modules,
      default_features = v_features,
      default_settings = v_settings,
      terminology = v_terms
  where code = p_code;

  perform private.platform_audit('tenant_type.updated', 'tenant_type', jsonb_build_object(
    'code', p_code,
    'before', jsonb_build_object('name', v_type.name, 'is_active', v_type.is_active,
                                 'default_modules', to_jsonb(v_type.default_modules)),
    'after', jsonb_build_object('name', trim(p_name), 'is_active', p_is_active,
                                'default_modules', to_jsonb(v_modules))));
end;
$$;

-- -----------------------------------------------------------------------------
-- 7) Kurum bazında: durum, hediye; aç/kapa ve yapılandırma yöneticiye açılır
-- -----------------------------------------------------------------------------
-- Kurumun hak ettiği modüller ve açık özellikler (private fonksiyonlar
-- PostgREST'e kapalı olduğu için yönetici sarmalayıcısı).
create or replace function public.admin_tenant_entitlements(p_tenant_id uuid)
returns json
language plpgsql
stable
security definer
set search_path = ''
as $$
begin
  perform private.require_platform_admin();
  return json_build_object(
    'entitled', coalesce((select json_agg(x) from private.entitled_modules(p_tenant_id) x), '[]'),
    'active',   coalesce((select json_agg(x) from private.active_modules(p_tenant_id) x), '[]'),
    'features', to_json(private.tenant_features(p_tenant_id))
  );
end;
$$;

create or replace function public.admin_set_tenant_gift(
  p_tenant_id uuid,
  p_module    text,
  p_gift      boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_module public.modules;
begin
  perform private.require_platform_admin();

  if not exists (select 1 from public.tenants where id = p_tenant_id) then
    raise exception 'Kurum bulunamadı.' using errcode = '22023';
  end if;
  select * into v_module from public.modules where code = p_module and is_active;
  if v_module.code is null then
    raise exception 'Modül bulunamadı ya da platformda kapalı.' using errcode = '22023';
  end if;
  if v_module.is_core then
    raise exception 'Çekirdek modül zaten her kurumda açık.' using errcode = 'P0001';
  end if;

  if p_gift then
    -- Kurum eklentiyi zaten satın aldıysa kayıt olduğu gibi kalır (ücretli).
    insert into public.tenant_addons (tenant_id, module_code, is_gift)
    values (p_tenant_id, p_module, true)
    on conflict do nothing;
    perform public.set_module_enabled(p_tenant_id, p_module, true);
  else
    delete from public.tenant_addons
    where tenant_id = p_tenant_id and module_code = p_module and is_gift;
    perform public.reconcile_tenant_modules(p_tenant_id);
  end if;

  perform private.platform_audit(
    case when p_gift then 'tenant.module_gifted' else 'tenant.module_gift_removed' end,
    'tenant_addon', jsonb_build_object('module', p_module), p_tenant_id);
end;
$$;

create or replace function public.set_module_enabled(p_tenant_id uuid, p_module text, p_enabled boolean)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_module public.modules;
begin
  if not ((select private.has_permission(p_tenant_id, 'core.module.manage'))
          or (select private.is_platform_admin())) then
    raise exception 'Bu işlem için yetkiniz yok.' using errcode = '42501';
  end if;

  select * into v_module from public.modules where code = p_module and is_active;
  if v_module.code is null then
    raise exception 'Modül bulunamadı.' using errcode = '22023';
  end if;

  if p_enabled then
    if p_module not in (select private.entitled_modules(p_tenant_id)) then
      raise exception 'Bu modül planınıza dahil değil.' using errcode = 'P0001',
        hint = 'not_entitled';
    end if;

    -- Modül ve tüm bağımlılıkları (hak kümesi bağımlılıkları zaten kapsar).
    insert into public.tenant_modules (tenant_id, module_code, is_enabled)
    select p_tenant_id, d.code, true
    from (
      with recursive deps as (
        select p_module as code
        union
        select dep
        from deps
        join public.modules m on m.code = deps.code
        cross join lateral unnest(m.depends_on) as dep
      )
      select code from deps
    ) d
    on conflict (tenant_id, module_code)
      do update set is_enabled = true, updated_at = now();
  else
    if v_module.is_core then
      raise exception 'Çekirdek modüller kapatılamaz.' using errcode = '22023';
    end if;

    -- Modül ve ona (dolaylı) bağımlı modüller; çekirdek hariç.
    update public.tenant_modules tm
    set is_enabled = false, updated_at = now()
    where tm.tenant_id = p_tenant_id
      and tm.module_code in (
        with recursive dependents as (
          select p_module as code
          union
          select m.code
          from public.modules m
          join dependents d on d.code = any (m.depends_on)
        )
        select code from dependents
      )
      and tm.module_code not in (select code from public.modules where is_core);
  end if;
end;
$$;

create or replace function public.set_module_config(
  p_tenant_id uuid,
  p_module    text,
  p_features  jsonb default null,
  p_settings  jsonb default null
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_key      text;
  v_value    jsonb;
  v_feature  public.module_features;
  v_modules  text[];
  v_pending  text[] := '{}';
  v_code     text;
  v_dep      public.module_features;
begin
  if not ((select private.has_permission(p_tenant_id, 'core.module.manage'))
          or (select private.is_platform_admin())) then
    raise exception 'Bu işlem için yetkiniz yok.' using errcode = '42501';
  end if;

  v_modules := array(select private.active_modules(p_tenant_id));
  if not (p_module = any (v_modules)) then
    raise exception 'Modül etkin değil.' using errcode = '22023';
  end if;

  if p_features is not null then
    if jsonb_typeof(p_features) <> 'object' then
      raise exception 'Geçersiz özellik listesi.' using errcode = '22023';
    end if;

    for v_key, v_value in select * from jsonb_each(p_features) loop
      select * into v_feature
      from public.module_features
      where module_code = p_module and key = v_key and is_active;

      if v_feature.key is null then
        raise exception 'Bilinmeyen özellik: %', v_key using errcode = '22023';
      end if;
      if jsonb_typeof(v_value) <> 'boolean' then
        raise exception 'Özellik değeri açık/kapalı olmalı: %', v_key using errcode = '22023';
      end if;

      if v_value = 'true'::jsonb then
        if not (v_feature.requires_modules <@ v_modules) then
          raise exception '"%" için önce şu modüller açılmalı: %',
            v_feature.name, array_to_string(v_feature.requires_modules, ', ')
            using errcode = 'P0001', hint = 'requires_modules';
        end if;
        if not private.plan_allows(p_tenant_id, v_feature.min_plan) then
          raise exception '"%" planınıza dahil değil.', v_feature.name
            using errcode = 'P0001', hint = 'not_entitled';
        end if;
        v_pending := v_pending || v_feature.depends_on;
      end if;
    end loop;

    update public.tenant_modules
    set features = features || p_features, updated_at = now()
    where tenant_id = p_tenant_id and module_code = p_module;

    -- Bağımlılıkları aç (zincir boyunca).
    while cardinality(v_pending) > 0 loop
      v_code := v_pending[1];
      v_pending := v_pending[2:];

      select * into v_dep
      from public.module_features
      where module_code || '.' || key = v_code and is_active;

      continue when v_dep.key is null;

      if not (v_dep.module_code = any (v_modules)) then
        raise exception '"%" özelliği için "%" modülü açık olmalı.', v_dep.name, v_dep.module_code
          using errcode = 'P0001', hint = 'requires_modules';
      end if;

      update public.tenant_modules
      set features = features || jsonb_build_object(v_dep.key, true), updated_at = now()
      where tenant_id = p_tenant_id
        and module_code = v_dep.module_code
        and coalesce((features ->> v_dep.key)::boolean, v_dep.default_enabled) is not true;

      v_pending := v_pending || v_dep.depends_on;
    end loop;
  end if;

  if p_settings is not null then
    if jsonb_typeof(p_settings) <> 'object' or length(p_settings::text) > 8000 then
      raise exception 'Geçersiz ayarlar.' using errcode = '22023';
    end if;

    update public.tenant_modules
    set settings = p_settings, updated_at = now()
    where tenant_id = p_tenant_id and module_code = p_module;
  end if;
end;
$$;

-- -----------------------------------------------------------------------------
-- 8) Yetkiler
-- -----------------------------------------------------------------------------
revoke execute on function public.admin_update_module(text, text, text, boolean, boolean, numeric, integer, text[]) from public, anon;
revoke execute on function public.admin_update_feature(text, text, text, text, boolean, boolean, text, integer) from public, anon;
revoke execute on function public.admin_update_tenant_type(text, text, text, boolean, text[], jsonb, jsonb, jsonb) from public, anon;
revoke execute on function public.admin_tenant_entitlements(uuid) from public, anon;
revoke execute on function public.admin_set_tenant_gift(uuid, text, boolean) from public, anon;
grant execute on function public.admin_update_module(text, text, text, boolean, boolean, numeric, integer, text[]) to authenticated;
grant execute on function public.admin_update_feature(text, text, text, text, boolean, boolean, text, integer) to authenticated;
grant execute on function public.admin_update_tenant_type(text, text, text, boolean, text[], jsonb, jsonb, jsonb) to authenticated;
grant execute on function public.admin_tenant_entitlements(uuid) to authenticated;
grant execute on function public.admin_set_tenant_gift(uuid, text, boolean) to authenticated;
