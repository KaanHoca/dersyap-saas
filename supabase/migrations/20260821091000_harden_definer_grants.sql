-- =============================================================================
-- SECURITY DEFINER fonksiyon yetkilerini sıkılaştırma
-- =============================================================================
-- Fonksiyonlar zaten içeride is_platform_admin()/has_permission() ile korunuyor;
-- yine de anon rolünün bu RPC'leri çağırabilmesi gereksiz. PostgreSQL varsayılanı
-- EXECUTE'u PUBLIC'e verir (anon dahil). PUBLIC'ten geri alıp yalnızca
-- authenticated'e vererek yüzeyi daraltıyoruz (advisor: anon_security_definer).
revoke execute on function public.am_i_platform_admin() from public;
revoke execute on function public.admin_tenants() from public;
revoke execute on function public.admin_platform_summary() from public;
revoke execute on function public.admin_set_tenant_plan(uuid, text) from public;
revoke execute on function public.admin_set_tenant_status(uuid, text) from public;
revoke execute on function public.admin_update_plan(text, numeric, numeric, int, int, int) from public;
revoke execute on function public.admin_set_module_price(text, numeric) from public;
revoke execute on function public.payroll_earnings(uuid, date, date) from public;

grant execute on function public.am_i_platform_admin() to authenticated;
grant execute on function public.admin_tenants() to authenticated;
grant execute on function public.admin_platform_summary() to authenticated;
grant execute on function public.admin_set_tenant_plan(uuid, text) to authenticated;
grant execute on function public.admin_set_tenant_status(uuid, text) to authenticated;
grant execute on function public.admin_update_plan(text, numeric, numeric, int, int, int) to authenticated;
grant execute on function public.admin_set_module_price(text, numeric) to authenticated;
grant execute on function public.payroll_earnings(uuid, date, date) to authenticated;
