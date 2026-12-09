import { requireModuleContext } from '@/lib/auth/tenant-context'

/** Modül kapısı: öğrenci ek alanları öğrenci modülüne bağlıdır. */
export default async function EkAlanlarLayout({
  children,
  params,
}: LayoutProps<'/[tenant]/ayarlar/ek-alanlar'>) {
  const { tenant } = await params
  await requireModuleContext(tenant, 'students')
  return children
}
