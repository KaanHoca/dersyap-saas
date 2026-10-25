import { requireModuleContext } from '@/lib/auth/tenant-context'

/** Modül kapısı: modül kapalıysa bu rotanın tüm sayfaları 404. */
export default async function SozlesmelerLayout({
  children,
  params,
}: LayoutProps<'/[tenant]/sozlesmeler'>) {
  const { tenant } = await params
  await requireModuleContext(tenant, 'finance')
  return children
}
