import { requireFeature, requireModuleContext } from '@/lib/auth/tenant-context'

/** Bireysel dersler: eğitim modülü + "Bireysel dersler" özelliği. */
export default async function BireyselLayout({ children, params }: LayoutProps<'/[tenant]/bireysel'>) {
  const { tenant } = await params
  const context = await requireModuleContext(tenant, 'academics')
  requireFeature(context, 'academics.private_lessons')
  return children
}
