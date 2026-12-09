import { requireModuleContext } from '@/lib/auth/tenant-context'

/** Modül kapısı: modül kapalıysa bu rotanın tüm sayfaları 404. */
export default async function GelisimLayout({
  children,
  params,
}: LayoutProps<'/[tenant]/gelisim'>) {
  const { tenant } = await params
  await requireModuleContext(tenant, 'music_progress')
  return children
}
