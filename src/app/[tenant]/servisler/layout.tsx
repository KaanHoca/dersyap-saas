import { requireModuleContext } from '@/lib/auth/tenant-context'

/** Modül kapısı: modül kapalıysa bu rotanın tüm sayfaları 404. */
export default async function ServislerLayout({
  children,
  params,
}: LayoutProps<'/[tenant]/servisler'>) {
  const { tenant } = await params
  await requireModuleContext(tenant, 'transport')
  return children
}
