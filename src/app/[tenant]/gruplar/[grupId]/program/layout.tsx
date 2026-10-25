import { requireModuleContext } from '@/lib/auth/tenant-context'

/** Modül kapısı: modül kapalıysa bu rotanın tüm sayfaları 404. */
export default async function GrupProgramLayout({
  children,
  params,
}: LayoutProps<'/[tenant]/gruplar/[grupId]/program'>) {
  const { tenant } = await params
  await requireModuleContext(tenant, 'scheduling')
  return children
}
