import { requireModuleContext } from '@/lib/auth/tenant-context'

/** Modül kapısı: iletişim modülü kapalıysa bu rotanın tüm sayfaları 404. */
export default async function DuyurularLayout({
  children,
  params,
}: LayoutProps<'/[tenant]/duyurular'>) {
  const { tenant } = await params
  await requireModuleContext(tenant, 'communication')
  return children
}
