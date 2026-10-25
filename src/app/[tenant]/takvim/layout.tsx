import { requireModuleContext } from '@/lib/auth/tenant-context'

/** Modül kapısı: modül kapalıysa bu rotanın tüm sayfaları 404. */
export default async function TakvimLayout({
  children,
  params,
}: LayoutProps<'/[tenant]/takvim'>) {
  const { tenant } = await params
  await requireModuleContext(tenant, 'scheduling')
  return children
}
