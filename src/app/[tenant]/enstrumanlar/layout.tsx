import { requireModuleContext } from '@/lib/auth/tenant-context'

/** Modül kapısı: modül kapalıysa bu rotanın tüm sayfaları 404. */
export default async function EnstrumanlarLayout({
  children,
  params,
}: LayoutProps<'/[tenant]/enstrumanlar'>) {
  const { tenant } = await params
  await requireModuleContext(tenant, 'instrument_rental')
  return children
}
