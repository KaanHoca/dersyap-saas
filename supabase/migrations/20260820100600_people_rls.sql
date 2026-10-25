-- =============================================================================
-- DersYap — Kişi tablolarının RLS politikaları
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Portal erişimi
-- -----------------------------------------------------------------------------
-- Veli ve öğrenci hesapları current_tenant_ids() kapsamına girmez; erişimleri
-- yalnızca bu fonksiyonun döndürdüğü öğrencilerle sınırlıdır. Bir veli
-- kurumdaki diğer öğrencileri hiçbir koşulda göremez.
-- current_tenant_ids() ile aynı gerekçeyle küme döndürüyor.
create or replace function private.portal_student_ids()
returns setof uuid
language sql
stable
security definer
set search_path = ''
as $$
  select distinct sid
  from (
    -- Öğrencinin kendi portal hesabı
    select s.id as sid
    from public.students s
    where s.portal_user_id = (select auth.uid())
      and s.deleted_at is null
    union
    -- Velinin erişebildiği öğrenciler
    select sg.student_id
    from public.student_guardians sg
    join public.guardians g on g.id = sg.guardian_id
    where g.portal_user_id = (select auth.uid())
      and sg.portal_access
      and g.deleted_at is null
  ) accessible;
$$;

comment on function private.portal_student_ids() is
  'Portal kullanıcısının (veli ya da öğrenci) erişebildiği öğrenci kimlikleri.';

grant execute on function private.portal_student_ids() to authenticated;
revoke execute on function private.portal_student_ids() from anon;

-- -----------------------------------------------------------------------------
alter table public.custom_field_definitions enable row level security;
alter table public.students                 enable row level security;
alter table public.guardians                enable row level security;
alter table public.student_guardians        enable row level security;
alter table public.staff                    enable row level security;
alter table public.student_documents        enable row level security;

-- =============================================================================
-- custom_field_definitions
-- =============================================================================
-- Alan tanımlarını kurumdaki herkes okuyabilir (formları çizebilmek için),
-- yalnızca kurum ayarlarını yönetenler değiştirebilir.
create policy custom_fields_select_member on public.custom_field_definitions
  for select to authenticated
  using (tenant_id in (select private.current_tenant_ids()));

create policy custom_fields_write_permitted on public.custom_field_definitions
  for all to authenticated
  using ((select private.has_permission(tenant_id, 'core.tenant.update')))
  with check ((select private.has_permission(tenant_id, 'core.tenant.update')));

-- =============================================================================
-- students
-- =============================================================================
create policy students_select_staff on public.students
  for select to authenticated
  using (
    (select private.has_permission(tenant_id, 'students.student.read'))
    and (select private.is_module_enabled(tenant_id, 'students'))
  );

-- Veli ve öğrenci kendi kaydını görür. Bu politika ayrı tutuluyor çünkü izin
-- kontrolü değil, kişisel bağ kontrolü yapıyor.
create policy students_select_portal on public.students
  for select to authenticated
  using (id in (select private.portal_student_ids()));

create policy students_insert_permitted on public.students
  for insert to authenticated
  with check (
    (select private.has_permission(tenant_id, 'students.student.create'))
    and (select private.is_module_enabled(tenant_id, 'students'))
  );

create policy students_update_permitted on public.students
  for update to authenticated
  using ((select private.has_permission(tenant_id, 'students.student.update')))
  with check ((select private.has_permission(tenant_id, 'students.student.update')));

create policy students_delete_permitted on public.students
  for delete to authenticated
  using ((select private.has_permission(tenant_id, 'students.student.delete')));

-- =============================================================================
-- guardians
-- =============================================================================
create policy guardians_select_staff on public.guardians
  for select to authenticated
  using ((select private.has_permission(tenant_id, 'students.guardian.read')));

-- Veli kendi kaydını görür.
create policy guardians_select_own on public.guardians
  for select to authenticated
  using (portal_user_id = (select auth.uid()));

create policy guardians_write_permitted on public.guardians
  for all to authenticated
  using ((select private.has_permission(tenant_id, 'students.guardian.manage')))
  with check ((select private.has_permission(tenant_id, 'students.guardian.manage')));

-- =============================================================================
-- student_guardians
-- =============================================================================
create policy student_guardians_select_staff on public.student_guardians
  for select to authenticated
  using ((select private.has_permission(tenant_id, 'students.guardian.read')));

create policy student_guardians_select_portal on public.student_guardians
  for select to authenticated
  using (student_id in (select private.portal_student_ids()));

create policy student_guardians_write_permitted on public.student_guardians
  for all to authenticated
  using ((select private.has_permission(tenant_id, 'students.guardian.manage')))
  with check ((select private.has_permission(tenant_id, 'students.guardian.manage')));

-- =============================================================================
-- staff
-- =============================================================================
-- Personel listesini kurumdaki tüm çalışanlar görebilir: ders programında
-- öğretmen seçmek, nöbet listesi hazırlamak için gerekli. Ancak kimlik ve
-- özlük bilgileri hassas olduğundan, düzenleme yetkisi ayrı.
create policy staff_select_member on public.staff
  for select to authenticated
  using (tenant_id in (select private.current_tenant_ids()));

create policy staff_write_permitted on public.staff
  for all to authenticated
  using ((select private.has_permission(tenant_id, 'hr.staff.manage')))
  with check ((select private.has_permission(tenant_id, 'hr.staff.manage')));

-- Personel kendi kaydını güncelleyebilir (telefon, fotoğraf gibi).
create policy staff_update_own on public.staff
  for update to authenticated
  using (
    public.staff.membership_id in (
      select m.id from public.memberships m where m.user_id = (select auth.uid())
    )
  )
  with check (
    public.staff.membership_id in (
      select m.id from public.memberships m where m.user_id = (select auth.uid())
    )
  );

-- =============================================================================
-- student_documents
-- =============================================================================
create policy student_documents_select_staff on public.student_documents
  for select to authenticated
  using ((select private.has_permission(tenant_id, 'students.document.manage')));

create policy student_documents_select_portal on public.student_documents
  for select to authenticated
  using (student_id in (select private.portal_student_ids()));

create policy student_documents_write_permitted on public.student_documents
  for all to authenticated
  using ((select private.has_permission(tenant_id, 'students.document.manage')))
  with check ((select private.has_permission(tenant_id, 'students.document.manage')));

-- =============================================================================
-- Tablo düzeyi ayrıcalıklar
-- =============================================================================
grant select, insert, update, delete on public.custom_field_definitions to authenticated;
grant select, insert, update, delete on public.students to authenticated;
grant select, insert, update, delete on public.guardians to authenticated;
grant select, insert, update, delete on public.student_guardians to authenticated;
grant select, insert, update, delete on public.staff to authenticated;
grant select, insert, update, delete on public.student_documents to authenticated;
