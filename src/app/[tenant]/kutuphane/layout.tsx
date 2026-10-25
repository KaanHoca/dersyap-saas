import { requireModuleContext } from '@/lib/auth/tenant-context'

/** Modül kapısı: modül kapalıysa bu rotanın tüm sayfaları 404. */
export default async function KutuphaneLayout({
  children,
  params,
}: LayoutProps<'/[tenant]/kutuphane'>) {
  const { tenant } = await params
  await requireModuleContext(tenant, 'library')
  return children
}
