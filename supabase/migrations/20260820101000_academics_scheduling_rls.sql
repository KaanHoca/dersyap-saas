-- =============================================================================
-- DersYap — Eğitim yapısı ve takvim tablolarının RLS politikaları
-- =============================================================================

alter table public.subjects             enable row level security;
alter table public.courses              enable row level security;
alter table public.classrooms           enable row level security;
alter table public.class_groups         enable row level security;
alter table public.class_group_teachers enable row level security;
alter table public.enrollments          enable row level security;
alter table public.holidays             enable row level security;
alter table public.session_series       enable row level security;
alter table public.sessions             enable row level security;
alter table public.attendance           enable row level security;

-- =============================================================================
-- Tanım tabloları: kurumdaki herkes okur, yetkili olan düzenler
-- =============================================================================
-- Okuma iznini geniş tutmanın sebebi: ders programı ekranı branş, derslik ve
-- program adlarını göstermek zorunda. Bunları izne bağlamak, öğretmenin kendi
-- ders programını göremediği bir sisteme yol açardı.

create policy subjects_select_member on public.subjects
  for select to authenticated
  using (tenant_id in (select private.current_tenant_ids()));

create policy subjects_write_permitted on public.subjects
  for all to authenticated
  using ((select private.has_permission(tenant_id, 'academics.subject.manage')))
  with check ((select private.has_permission(tenant_id, 'academics.subject.manage')));

create policy courses_select_member on public.courses
  for select to authenticated
  using (tenant_id in (select private.current_tenant_ids()));

create policy courses_write_permitted on public.courses
  for all to authenticated
  using ((select private.has_permission(tenant_id, 'academics.course.manage')))
  with check ((select private.has_permission(tenant_id, 'academics.course.manage')));

create policy classrooms_select_member on public.classrooms
  for select to authenticated
  using (tenant_id in (select private.current_tenant_ids()));

create policy classrooms_write_permitted on public.classrooms
  for all to authenticated
  using ((select private.has_permission(tenant_id, 'academics.classroom.manage')))
  with check ((select private.has_permission(tenant_id, 'academics.classroom.manage')));

-- =============================================================================
-- class_groups
-- =============================================================================
create policy class_groups_select_member on public.class_groups
  for select to authenticated
  using (tenant_id in (select private.current_tenant_ids()));

-- Veli/öğrenci portalı: yalnızca kayıtlı olunan gruplar.
create policy class_groups_select_portal on public.class_groups
  for select to authenticated
  using (
    exists (
      select 1 from public.enrollments e
      where e.class_group_id = public.class_groups.id
        and e.student_id in (select private.portal_student_ids())
    )
  );

create policy class_groups_write_permitted on public.class_groups
  for all to authenticated
  using ((select private.has_permission(tenant_id, 'academics.class_group.manage')))
  with check ((select private.has_permission(tenant_id, 'academics.class_group.manage')));

create policy class_group_teachers_select_member on public.class_group_teachers
  for select to authenticated
  using (tenant_id in (select private.current_tenant_ids()));

create policy class_group_teachers_write_permitted on public.class_group_teachers
  for all to authenticated
  using ((select private.has_permission(tenant_id, 'academics.class_group.manage')))
  with check ((select private.has_permission(tenant_id, 'academics.class_group.manage')));

-- =============================================================================
-- enrollments
-- =============================================================================
create policy enrollments_select_staff on public.enrollments
  for select to authenticated
  using ((select private.has_permission(tenant_id, 'students.student.read')));

create policy enrollments_select_portal on public.enrollments
  for select to authenticated
  using (student_id in (select private.portal_student_ids()));

create policy enrollments_write_permitted on public.enrollments
  for all to authenticated
  using ((select private.has_permission(tenant_id, 'academics.enrollment.manage')))
  with check ((select private.has_permission(tenant_id, 'academics.enrollment.manage')));

-- =============================================================================
-- holidays
-- =============================================================================
-- Resmi tatiller (tenant_id null) herkese açık; kurum tatilleri kuruma özel.
create policy holidays_select_visible on public.holidays
  for select to authenticated
  using (
    tenant_id is null
    or tenant_id in (select private.current_tenant_ids())
  );

create policy holidays_write_permitted on public.holidays
  for all to authenticated
  using (
    tenant_id is not null
    and (select private.has_permission(tenant_id, 'scheduling.session.manage'))
  )
  with check (
    tenant_id is not null
    and (select private.has_permission(tenant_id, 'scheduling.session.manage'))
  );

-- =============================================================================
-- session_series
-- =============================================================================
create policy session_series_select_member on public.session_series
  for select to authenticated
  using (
    tenant_id in (select private.current_tenant_ids())
    and (select private.is_module_enabled(tenant_id, 'scheduling'))
  );

create policy session_series_write_permitted on public.session_series
  for all to authenticated
  using ((select private.has_permission(tenant_id, 'scheduling.session.manage')))
  with check ((select private.has_permission(tenant_id, 'scheduling.session.manage')));

-- =============================================================================
-- sessions
-- =============================================================================
create policy sessions_select_staff on public.sessions
  for select to authenticated
  using (
    (select private.has_permission(tenant_id, 'scheduling.session.read'))
    and (select private.is_module_enabled(tenant_id, 'scheduling'))
  );

create policy sessions_select_portal on public.sessions
  for select to authenticated
  using (
    exists (
      select 1 from public.enrollments e
      where e.class_group_id = public.sessions.class_group_id
        and e.student_id in (select private.portal_student_ids())
        and e.status = 'active'
    )
  );

create policy sessions_write_permitted on public.sessions
  for all to authenticated
  using ((select private.has_permission(tenant_id, 'scheduling.session.manage')))
  with check ((select private.has_permission(tenant_id, 'scheduling.session.manage')));

-- Öğretmen ders programını değiştiremez ama kendi dersinin konusunu, notunu ve
-- yoklama durumunu güncelleyebilmeli. Bu politika yalnızca kendi derslerini
-- kapsar; başkasının dersine dokunamaz.
create policy sessions_update_own_teacher on public.sessions
  for update to authenticated
  using (
    (select private.has_permission(tenant_id, 'scheduling.attendance.record'))
    and teacher_id = (select private.current_staff_id(tenant_id))
  )
  with check (
    (select private.has_permission(tenant_id, 'scheduling.attendance.record'))
    and teacher_id = (select private.current_staff_id(tenant_id))
  );

-- =============================================================================
-- attendance
-- =============================================================================
create policy attendance_select_staff on public.attendance
  for select to authenticated
  using ((select private.has_permission(tenant_id, 'scheduling.attendance.read')));

create policy attendance_select_portal on public.attendance
  for select to authenticated
  using (student_id in (select private.portal_student_ids()));

create policy attendance_write_permitted on public.attendance
  for all to authenticated
  using ((select private.has_permission(tenant_id, 'scheduling.attendance.record')))
  with check ((select private.has_permission(tenant_id, 'scheduling.attendance.record')));

-- =============================================================================
-- Tablo düzeyi ayrıcalıklar
-- =============================================================================
grant select, insert, update, delete on public.subjects to authenticated;
grant select, insert, update, delete on public.courses to authenticated;
grant select, insert, update, delete on public.classrooms to authenticated;
grant select, insert, update, delete on public.class_groups to authenticated;
grant select, insert, update, delete on public.class_group_teachers to authenticated;
grant select, insert, update, delete on public.enrollments to authenticated;
grant select, insert, update, delete on public.holidays to authenticated;
grant select, insert, update, delete on public.session_series to authenticated;
grant select, insert, update, delete on public.sessions to authenticated;
grant select, insert, update, delete on public.attendance to authenticated;
