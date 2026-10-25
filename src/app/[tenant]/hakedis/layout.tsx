import { requireModuleContext } from '@/lib/auth/tenant-context'

/** Modül kapısı: modül kapalıysa bu rotanın tüm sayfaları 404. */
export default async function HakedisLayout({
  children,
  params,
}: LayoutProps<'/[tenant]/hakedis'>) {
  const { tenant } = await params
  await requireModuleContext(tenant, 'payroll')
  return children
}
