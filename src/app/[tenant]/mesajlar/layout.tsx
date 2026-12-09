import { requireModuleContext } from '@/lib/auth/tenant-context'

/** Modül kapısı: iletişim modülü kapalıysa bu rotanın tüm sayfaları 404. */
export default async function MesajlarLayout({
  children,
  params,
}: LayoutProps<'/[tenant]/mesajlar'>) {
  const { tenant } = await params
  await requireModuleContext(tenant, 'communication')
  return children
}
