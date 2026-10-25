import { requireFeature, requireModuleContext } from '@/lib/auth/tenant-context'

/** Modül kapısı: modül kapalıysa bu rotanın tüm sayfaları 404. */
export default async function DersliklerLayout({
  children,
  params,
}: LayoutProps<'/[tenant]/derslikler'>) {
  const { tenant } = await params
  const context = await requireModuleContext(tenant, 'academics')
  requireFeature(context, 'academics.classrooms')
  return children
}
