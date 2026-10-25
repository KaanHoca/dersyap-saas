import { requireFeature, requireModuleContext } from '@/lib/auth/tenant-context'

/** Modül kapısı: modül kapalıysa bu rotanın tüm sayfaları 404. */
export default async function VelilerLayout({
  children,
  params,
}: LayoutProps<'/[tenant]/veliler'>) {
  const { tenant } = await params
  const context = await requireModuleContext(tenant, 'students')
  requireFeature(context, 'students.guardians')
  return children
}
