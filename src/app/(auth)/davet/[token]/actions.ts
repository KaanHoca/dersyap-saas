'use server'

import { revalidatePath } from 'next/cache'
import { redirect } from 'next/navigation'

import { getTenantContext, hasPermission, isModuleEnabled } from '@/lib/auth/tenant-context'
import { createClient } from '@/lib/supabase/server'

// useActionState önceki durumu ikinci argüman olarak verir; burada kullanılmaz.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
export async function daveteKatil(token: string, _onceki: { error?: string }): Promise<{ error?: string }> {
  const supabase = await createClient()
  const { data, error } = await supabase.rpc('accept_invitation', { p_token: token })
  if (error || !data) {
    if (error && ['22023', '42501', '28000'].includes(error.code ?? '') && error.message) return { error: error.message }
    console.error('Davet kabul edilemedi', error)
    return { error: 'Davet kabul edilemedi. Lütfen tekrar deneyin.' }
  }

  const { data: kurum } = await supabase.from('tenants').select('slug').eq('id', data.tenant_id).single()
  revalidatePath('/', 'layout')
  if (!kurum) redirect('/panel')

  // Öğretmen doğrudan kendi haftalık çizelgesine gider.
  const context = await getTenantContext(kurum.slug)
  const cizelge = context && isModuleEnabled(context, 'scheduling') && hasPermission(context, 'scheduling.session.read')
  redirect(cizelge ? `/${kurum.slug}/cizelge` : `/${kurum.slug}`)
}
