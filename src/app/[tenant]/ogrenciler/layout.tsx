import { requireModuleContext } from '@/lib/auth/tenant-context'

/** Modül kapısı: modül kapalıysa bu rotanın tüm sayfaları 404. */
export default async function OgrencilerLayout({
  children,
  params,
}: LayoutProps<'/[tenant]/ogrenciler'>) {
  const { tenant } = await params
  await requireModuleContext(tenant, 'students')
  return children
}
