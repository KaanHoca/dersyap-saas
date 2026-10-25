-- =============================================================================
-- membership_roles: satır güncellemesi kapalı
-- =============================================================================
-- guard_membership_roles güncellemede yalnızca yeni rolü denetliyordu: üye
-- yönetimi izni olan biri sahibin satırındaki role_id'yi başka bir rolle
-- değiştirip sahibi yetkisiz bırakabilirdi. Bu tablo saf bir bağlantı;
-- rol değişikliği silme + ekleme ile yapılır ve ikisi de tetikleyiciyle
-- korunur. Uygulama satır güncellemesi kullanmıyor.
revoke update on public.membership_roles from authenticated;
