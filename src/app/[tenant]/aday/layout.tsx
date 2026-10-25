import { requireModuleContext } from '@/lib/auth/tenant-context'

/** Modül kapısı: modül kapalıysa bu rotanın tüm sayfaları 404. */
export default async function AdayLayout({
  children,
  params,
}: LayoutProps<'/[tenant]/aday'>) {
  const { tenant } = await params
  await requireModuleContext(tenant, 'crm')
  return children
}
