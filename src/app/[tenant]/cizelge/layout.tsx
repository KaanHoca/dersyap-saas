import { requireModuleContext } from '@/lib/auth/tenant-context'

/** Modül kapısı: zamanlama modülü kapalıysa çizelge 404. */
export default async function CizelgeLayout({ children, params }: LayoutProps<'/[tenant]/cizelge'>) {
  const { tenant } = await params
  await requireModuleContext(tenant, 'scheduling')
  return children
}
