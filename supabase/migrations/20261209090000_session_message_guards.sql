-- =============================================================================
-- Ders ve mesaj güncellemelerine satır içi koruma
-- =============================================================================
-- 1) sessions: sessions_update_own_teacher politikası öğretmene kendi dersinde
--    HER kolonu güncelleme yolu açıyordu. cancel_session / restore_session /
--    postpone_session security invoker olduğu için yönetim izni olmayan öğretmen
--    bunları (ya da doğrudan PostgREST güncellemesini) kullanıp kendi dersini
--    "öğrenci geç iptali" yapabiliyor — hak ediş ve paket hakkı etkilenir —
--    ya da bitmemiş dersi tamamlandı sayabiliyordu.
--    Yönetim izni (scheduling.session.manage) olmayan çağıran yalnızca konu,
--    not ve yoklama zamanını değiştirebilir; durum yalnızca bitmiş planlı
--    dersin "completed" olmasına izin verir (yoklama akışı).
--
-- 2) messages: messages_update politikası gönderim iznine sahip kullanıcının
--    gönderilmiş/başarısız mesajı yeniden "queued" yapmasına, deneme sayısı ve
--    gönderim zamanı gibi kolonları değiştirmesine izin veriyordu (ücretli SMS
--    tekrar tekrar gönderilebilir). İstemcinin tek meşru geçişi:
--    queued → cancelled, ve WhatsApp için queued → sent (elle gönderildi).
--
-- SECURITY DEFINER fonksiyonlar (kuyruk, cron, dondurma vb.) sahip rolüyle
-- çalıştığı için current_user 'authenticated' olmaz ve bu korumalara takılmaz.
-- =============================================================================

create or replace function private.guard_session_update()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if current_user <> 'authenticated' then
    return new;
  end if;
  if (select private.has_permission(old.tenant_id, 'scheduling.session.manage')) then
    return new;
  end if;

  if (to_jsonb(new) - array['topic', 'notes', 'attendance_taken_at', 'status', 'updated_at'])
       is distinct from
     (to_jsonb(old) - array['topic', 'notes', 'attendance_taken_at', 'status', 'updated_at']) then
    raise exception 'Bu işlem için yetkiniz yok.' using errcode = '42501';
  end if;

  if new.status is distinct from old.status
     and not (old.status = 'scheduled' and new.status = 'completed' and old.ends_at <= now()) then
    raise exception 'Bu işlem için yetkiniz yok.' using errcode = '42501';
  end if;

  return new;
end;
$$;

drop trigger if exists sessions_guard_update on public.sessions;
create trigger sessions_guard_update
  before update on public.sessions
  for each row execute function private.guard_session_update();

-- Mevcut korumanın yerini alır: içerik/alıcı kontrolü artık "status ve sent_at
-- dışında hiçbir kolon değişmez" kuralının içinde.
create or replace function private.guard_message_update()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if current_user <> 'authenticated' then
    return new;
  end if;

  if (to_jsonb(new) - array['status', 'sent_at', 'updated_at'])
       is distinct from
     (to_jsonb(old) - array['status', 'sent_at', 'updated_at']) then
    raise exception 'Mesajın içeriği, alıcısı ve gönderim bilgileri değiştirilemez.' using errcode = '42501';
  end if;

  if old.status <> 'queued'
     or new.status not in ('sent', 'cancelled')
     or (new.status = 'sent' and old.channel <> 'whatsapp') then
    raise exception 'Geçersiz mesaj durumu.' using errcode = '22023';
  end if;

  if new.status = 'cancelled' and new.sent_at is distinct from old.sent_at then
    raise exception 'Geçersiz mesaj durumu.' using errcode = '22023';
  end if;

  return new;
end;
$$;
