import { requireModuleContext } from '@/lib/auth/tenant-context'

/** Modül kapısı: modül kapalıysa bu rotanın tüm sayfaları 404. */
export default async function RehberlikLayout({
  children,
  params,
}: LayoutProps<'/[tenant]/rehberlik'>) {
  const { tenant } = await params
  await requireModuleContext(tenant, 'guidance')
  return children
}
