import { requireModuleContext } from '@/lib/auth/tenant-context'

/** Modül kapısı: modül kapalıysa bu rotanın tüm sayfaları 404. */
export default async function PaketlerLayout({
  children,
  params,
}: LayoutProps<'/[tenant]/paketler'>) {
  const { tenant } = await params
  await requireModuleContext(tenant, 'lesson_packages')
  return children
}
