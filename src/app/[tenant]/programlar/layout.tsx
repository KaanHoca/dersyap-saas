import { requireModuleContext } from '@/lib/auth/tenant-context'

/** Modül kapısı: modül kapalıysa bu rotanın tüm sayfaları 404. */
export default async function ProgramlarLayout({
  children,
  params,
}: LayoutProps<'/[tenant]/programlar'>) {
  const { tenant } = await params
  await requireModuleContext(tenant, 'academics')
  return children
}
