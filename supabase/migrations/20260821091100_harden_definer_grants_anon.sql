-- =============================================================================
-- SECURITY DEFINER grant sıkılaştırma (devam) — anon'dan açık revoke
-- =============================================================================
-- PUBLIC'ten revoke bazı fonksiyonlarda anon erişimini tam kesmedi; anon'dan
-- açıkça geri alıyoruz. Fonksiyonlar zaten içeride is_platform_admin()/
-- has_permission() ile korunuyor — bu, yüzey daraltma amaçlı.
revoke execute on function public.admin_set_tenant_plan(uuid, text) from anon;
revoke execute on function public.admin_set_tenant_status(uuid, text) from anon;
revoke execute on function public.admin_update_plan(text, numeric, numeric, int, int, int) from anon;
revoke execute on function public.admin_set_module_price(text, numeric) from anon;
revoke execute on function public.payroll_earnings(uuid, date, date) from anon;
revoke execute on function public.am_i_platform_admin() from anon;
revoke execute on function public.admin_tenants() from anon;
revoke execute on function public.admin_platform_summary() from anon;
