import { requireFeature, requireModuleContext } from '@/lib/auth/tenant-context'

/** Modül kapısı: modül kapalıysa bu rotanın tüm sayfaları 404. */
export default async function YoklamaLayout({
  children,
  params,
}: LayoutProps<'/[tenant]/yoklama'>) {
  const { tenant } = await params
  const context = await requireModuleContext(tenant, 'scheduling')
  requireFeature(context, 'scheduling.attendance')
  return children
}
