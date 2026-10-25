import { requireModuleContext } from '@/lib/auth/tenant-context'

/** Modül kapısı: modül kapalıysa bu rotanın tüm sayfaları 404. */
export default async function DenemelerLayout({
  children,
  params,
}: LayoutProps<'/[tenant]/denemeler'>) {
  const { tenant } = await params
  await requireModuleContext(tenant, 'mock_exams')
  return children
}
