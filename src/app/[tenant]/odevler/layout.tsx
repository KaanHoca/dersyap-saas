import { requireModuleContext } from '@/lib/auth/tenant-context'

/** Modül kapısı: modül kapalıysa bu rotanın tüm sayfaları 404. */
export default async function OdevlerLayout({
  children,
  params,
}: LayoutProps<'/[tenant]/odevler'>) {
  const { tenant } = await params
  await requireModuleContext(tenant, 'homework')
  return children
}
