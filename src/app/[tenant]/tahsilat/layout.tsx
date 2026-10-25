import { requireModuleContext } from '@/lib/auth/tenant-context'

/** Modül kapısı: modül kapalıysa bu rotanın tüm sayfaları 404. */
export default async function TahsilatLayout({
  children,
  params,
}: LayoutProps<'/[tenant]/tahsilat'>) {
  const { tenant } = await params
  await requireModuleContext(tenant, 'finance')
  return children
}
