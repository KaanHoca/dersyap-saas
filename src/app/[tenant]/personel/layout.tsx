import { requireModuleContext } from '@/lib/auth/tenant-context'

/** Modül kapısı: modül kapalıysa bu rotanın tüm sayfaları 404. */
export default async function PersonelLayout({
  children,
  params,
}: LayoutProps<'/[tenant]/personel'>) {
  const { tenant } = await params
  await requireModuleContext(tenant, 'hr')
  return children
}
