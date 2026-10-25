-- =============================================================================
-- DersYap — Özellik katmanı
-- =============================================================================
-- Modül → Özellik → Ayar.
--
-- Bir modülün içinde kurumun açıp kapatabildiği alt yetenekler (öğrencide
-- "veli bilgileri", finansta "taksitli ödeme" gibi). Kapalı özellik ekranda,
-- formda, menüde ve sunucu aksiyonunda yoktur; verisi silinmez, gizlenir.
--
-- Katalog burada (module_features), ekran bağlantıları kodda
-- (src/lib/modules/features.ts). İkisi "modül.anahtar" koduyla eşleşir.
-- Kurumun seçimi tenant_modules.features içinde {anahtar: boolean}; anahtar
-- yoksa katalogdaki varsayılan geçerli.
-- =============================================================================

create table public.module_features (
  module_code       text not null references public.modules(code) on delete cascade,
  key               text not null,
  name              text not null,
  description       text,
  default_enabled   boolean not null default true,
  -- Önce açık olması gereken özellikler ("modül.anahtar" biçiminde, başka
  -- modülden de olabilir).
  depends_on        text[] not null default '{}',
  -- Açık olması gereken modüller (ör. programda ücret → finance).
  requires_modules  text[] not null default '{}',
  -- Özellik bu plandan itibaren kullanılabilir (null: her planda).
  min_plan          text references public.plans(code),
  sort_order        integer not null default 0,
  is_active         boolean not null default true,

  primary key (module_code, key),
  constraint module_features_key_format check (key ~ '^[a-z][a-z0-9_]{1,48}$')
);

comment on table public.module_features is
  'Modül içi açılıp kapatılabilen özellikler kataloğu. Kod tarafı: src/lib/modules/features.ts';

create index module_features_min_plan_idx on public.module_features (min_plan);

alter table public.module_features enable row level security;
create policy module_features_read on public.module_features
  for select to authenticated using (is_active);
grant select on public.module_features to authenticated;

alter table public.tenant_modules
  add column features jsonb not null default '{}'::jsonb;

comment on column public.tenant_modules.features is
  'Kurumun özellik seçimleri: {"anahtar": true|false}. Eksik anahtar katalog varsayılanını alır.';

-- =============================================================================
-- Katalog
-- =============================================================================
insert into public.module_features
  (module_code, key, name, description, default_enabled, depends_on, requires_modules, sort_order)
values
  -- Öğrenciler
  ('students', 'guardians',        'Veli bilgileri',
   'Öğrenci kaydında veli bilgisi, veli listesi ve öğrenci-veli bağlantıları.', true, '{}', '{}', 10),
  ('students', 'guardian_details', 'Veli ek bilgileri',
   'Velide ikinci telefon ve meslek alanları.', true, '{students.guardians}', '{}', 11),
  ('students', 'identity',         'Kimlik bilgileri',
   'T.C. kimlik no, doğum tarihi ve cinsiyet alanları.', true, '{}', '{}', 20),
  ('students', 'student_no',       'Öğrenci numarası',
   'Kurum içi öğrenci numarası alanı.', true, '{}', '{}', 30),
  ('students', 'school_info',      'Okul ve sınıf bilgisi',
   'Öğrencinin okulu ve sınıf/seviye alanları.', true, '{}', '{}', 40),
  ('students', 'address',          'Adres bilgileri',
   'Adres, il ve ilçe alanları.', true, '{}', '{}', 50),
  ('students', 'source',           'Kayıt kaynağı',
   'Öğrencinin kuruma nereden geldiği bilgisi.', true, '{}', '{}', 60),

  -- Eğitim
  ('academics', 'subjects',           'Branşlar',
   'Ders branşları; programları ve ödevleri branşa bağlama.', true, '{}', '{}', 10),
  ('academics', 'classrooms',         'Derslikler',
   'Derslik tanımları ve gruplara/derslere derslik atama.', true, '{}', '{}', 20),
  ('academics', 'teacher_assignment', 'Öğretmen ataması',
   'Gruplara ve ders programına öğretmen atama.', true, '{}', '{}', 30),
  ('academics', 'capacity',           'Kontenjan',
   'Grup kontenjanı ve doluluk takibi.', true, '{}', '{}', 40),
  ('academics', 'group_dates',        'Grup dönem tarihleri',
   'Gruplarda başlangıç ve bitiş tarihi.', true, '{}', '{}', 50),
  ('academics', 'course_fee',         'Programda varsayılan ücret',
   'Programlara varsayılan ücret tanımlama.', true, '{}', '{finance}', 60),

  -- Takvim
  ('scheduling', 'attendance',          'Yoklama',
   'Derslerde yoklama alma ve bekleyen yoklama takibi.', true, '{}', '{}', 10),
  ('scheduling', 'attendance_extended', 'Geç ve izinli durumları',
   'Yoklamada "geldi/gelmedi" dışında "geç" ve "izinli" seçenekleri.', true, '{scheduling.attendance}', '{}', 20),

  -- Finans
  ('finance', 'installments',     'Taksitli ödeme planı',
   'Sözleşmeyi taksitlere bölme. Kapalıyken sözleşme tek ödemelidir.', true, '{}', '{}', 10),
  ('finance', 'discounts',        'İndirim',
   'Sözleşmede indirim tutarı.', true, '{}', '{}', 20),
  ('finance', 'payment_details',  'Ödeme yöntemi ve referans',
   'Tahsilatta ödeme yöntemi ve dekont/referans numarası.', true, '{}', '{}', 30),
  ('finance', 'overdue_tracking', 'Gecikme takibi',
   'Gecikmiş alacak listesi ve gecikme uyarıları.', true, '{}', '{}', 40),

  -- Personel
  ('hr', 'identity',   'Kimlik numarası',
   'Personel kaydında T.C. kimlik no alanı.', true, '{}', '{}', 10),
  ('hr', 'employment', 'Çalışma bilgileri',
   'Çalışma şekli ve işe başlama tarihi.', true, '{}', '{}', 20),

  -- Aday ve ön kayıt
  ('crm', 'assignment', 'Personele atama',
   'Adayı bir personele atama.', true, '{}', '{hr}', 10),
  ('crm', 'follow_up',  'Takip tarihi',
   'Aday için sonraki aksiyon tarihi.', true, '{}', '{}', 20),
  ('crm', 'conversion', 'Öğrenciye dönüştürme',
   'Kazanılan adayı tek tıkla öğrenci kaydına çevirme.', true, '{}', '{}', 30),

  -- Ödev
  ('homework', 'subject_link',  'Branş bağlantısı',
   'Ödevi bir branşa bağlama.', true, '{academics.subjects}', '{}', 10),
  ('homework', 'overdue_badge', 'Gecikme rozeti',
   'Teslim tarihi geçen ödevlerde "Gecikti" rozeti.', true, '{}', '{}', 20),

  -- Sınavlar
  ('performance', 'penalty', 'Yanlış cezası',
   'Net hesabında yanlışların doğruları götürmesi.', true, '{}', '{}', 10),
  ('performance', 'ranking', 'Sıralama',
   'Sınav sonuçlarında nete göre sıralama.', true, '{}', '{}', 20),

  -- Deneme analizi
  ('mock_exams', 'penalty', 'Yanlış cezası',
   'Net hesabında yanlışların doğruları götürmesi.', true, '{}', '{}', 10),
  ('mock_exams', 'ranking', 'Sıralama',
   'Deneme sonuçlarında nete göre sıralama.', true, '{}', '{}', 20),

  -- Servis
  ('transport', 'driver_info',    'Şoför bilgisi',
   'Araçlarda şoför adı ve telefonu.', true, '{}', '{}', 10),
  ('transport', 'pickup_details', 'Biniş noktası ve saati',
   'Güzergahtaki öğrenci için biniş noktası ve saat.', true, '{}', '{}', 20),

  -- Kütüphane
  ('library', 'catalog_details', 'Kategori ve ISBN',
   'Kitaplarda kategori ve ISBN alanları.', true, '{}', '{}', 10),
  ('library', 'loan_limit',      'Ödünç limiti',
   'Öğrenci başına aynı anda alınabilecek kitap sınırı.', true, '{}', '{}', 20),

  -- Rehberlik
  ('guidance', 'counselor', 'Rehber ataması',
   'Görüşmeye rehber öğretmen atama.', true, '{}', '{hr}', 10),

  -- Hak ediş
  ('payroll', 'rate_types', 'Saatlik ve aylık ücret',
   'Ders başı ücretin yanında saatlik ve aylık maaş türleri.', true, '{}', '{}', 10);

-- Ayara dönüşen eski "göster/gizle" anahtarları özelliğe taşınır.
update public.tenant_modules
set features = features || jsonb_build_object('school_info', (settings->>'show_school_field')::boolean),
    settings = settings - 'show_school_field'
where module_code = 'students' and settings ? 'show_school_field';

update public.tenant_modules
set features = features || jsonb_build_object('overdue_badge', (settings->>'show_overdue_badge')::boolean),
    settings = settings - 'show_overdue_badge'
where module_code = 'homework' and settings ? 'show_overdue_badge';

-- =============================================================================
-- Çözümleme
-- =============================================================================

-- Kurumun kullanabildiği modüller: açık ve hak edilmiş.
create or replace function private.active_modules(p_tenant_id uuid)
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select tm.module_code
  from public.tenant_modules tm
  join public.modules m on m.code = tm.module_code and m.is_active
  where tm.tenant_id = p_tenant_id
    and tm.is_enabled
    and tm.module_code in (select private.entitled_modules(p_tenant_id));
$$;

-- Bir özellik planın kapsamında mı? Deneme süresinde her şey kapsamda.
create or replace function private.plan_allows(p_tenant_id uuid, p_min_plan text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_min_plan is null
    or exists (
      select 1 from public.tenants t
      where t.id = p_tenant_id
        and t.status = 'trial'
        and t.trial_ends_at > now()
    )
    or exists (
      select 1
      from public.tenants t
      join public.plans tp on tp.code = t.plan_code
      join public.plans mp on mp.code = p_min_plan
      where t.id = p_tenant_id
        and t.status in ('active', 'past_due')
        and tp.sort_order >= mp.sort_order
    );
$$;

-- Kurumda etkin özellikler ("modül.anahtar"). Bir özellik etkindir ancak:
-- modülü etkin, seçimi (ya da varsayılanı) açık, gerektirdiği modüller etkin,
-- planı kapsıyor ve bağımlı olduğu özelliklerin hepsi etkinse. Bağımlılık
-- zinciri sabit noktaya kadar elenir.
create or replace function private.tenant_features(p_tenant_id uuid)
returns text[]
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_modules  text[];
  v_features text[];
  v_next     text[];
begin
  v_modules := array(select private.active_modules(p_tenant_id));

  select coalesce(array_agg(f.module_code || '.' || f.key), '{}')
  into v_features
  from public.module_features f
  join public.tenant_modules tm
    on tm.tenant_id = p_tenant_id and tm.module_code = f.module_code
  where f.is_active
    and f.module_code = any (v_modules)
    and coalesce((tm.features ->> f.key)::boolean, f.default_enabled)
    and f.requires_modules <@ v_modules
    and private.plan_allows(p_tenant_id, f.min_plan);

  loop
    select coalesce(array_agg(f.module_code || '.' || f.key), '{}')
    into v_next
    from public.module_features f
    where (f.module_code || '.' || f.key) = any (v_features)
      and f.depends_on <@ v_features;

    exit when cardinality(v_next) = cardinality(v_features);
    v_features := v_next;
  end loop;

  return v_features;
end;
$$;

create or replace function private.has_feature(p_tenant_id uuid, p_feature text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select p_feature = any (private.tenant_features(p_tenant_id));
$$;

grant execute on function private.active_modules(uuid) to authenticated;
grant execute on function private.plan_allows(uuid, text) to authenticated;
grant execute on function private.tenant_features(uuid) to authenticated;
grant execute on function private.has_feature(uuid, text) to authenticated;

-- =============================================================================
-- Yazma yolu
-- =============================================================================

-- Modülü aç/kapat. Açarken hak kontrolü yapılır ve bağımlı olunan modüller de
-- açılır; kapatırken bu modüle bağımlı modüller de kapanır. Çekirdek kapanmaz.
create or replace function public.set_module_enabled(
  p_tenant_id uuid,
  p_module    text,
  p_enabled   boolean
)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_module public.modules;
begin
  if not (select private.has_permission(p_tenant_id, 'core.module.manage')) then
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

-- Modülün özellik seçimlerini ve ayarlarını kaydeder.
--   p_features: {"anahtar": true|false} — mevcut seçimlerin üzerine birleşir.
--               Açılan özelliğin bağımlı olduğu özellikler de açılır.
--   p_settings: ayar nesnesi (uygulama katmanında doğrulanmış) — tamamen
--               değiştirilir. null ise dokunulmaz.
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
  if not (select private.has_permission(p_tenant_id, 'core.module.manage')) then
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

revoke execute on function public.set_module_enabled(uuid, text, boolean) from public, anon;
revoke execute on function public.set_module_config(uuid, text, jsonb, jsonb) from public, anon;
grant execute on function public.set_module_enabled(uuid, text, boolean) to authenticated;
grant execute on function public.set_module_config(uuid, text, jsonb, jsonb) to authenticated;

-- =============================================================================
-- Kiracı bağlamı: etkin özellikler de dönsün
-- =============================================================================
create or replace function public.get_tenant_context(p_slug text)
returns jsonb
language sql
stable
security invoker
set search_path = ''
as $$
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
      join public.roles r on r.id = mr.role_id and r.tenant_id = t.id
      where mr.membership_id = m.id
    ), '[]'::jsonb),
    'permissions', coalesce((
      select jsonb_agg(distinct p.code)
      from public.permissions p
      where exists (
        select 1
        from public.membership_roles mr
        join public.roles r on r.id = mr.role_id and r.tenant_id = t.id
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
      where tm.tenant_id = t.id
        and tm.module_code in (select private.active_modules(t.id))
    ), '[]'::jsonb),
    'features', to_jsonb(private.tenant_features(t.id))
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
