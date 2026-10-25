import { requireModuleContext } from '@/lib/auth/tenant-context'

/** Modül kapısı: modül kapalıysa bu rotanın tüm sayfaları 404. */
export default async function RaporlarLayout({
  children,
  params,
}: LayoutProps<'/[tenant]/raporlar'>) {
  const { tenant } = await params
  await requireModuleContext(tenant, 'reports')
  return children
}
