import { notFound } from 'next/navigation'
import { Library } from 'lucide-react'

import { Card, CardContent } from '@/components/ui/card'
import {
  hasPermission,
  requireTenantContext,
  term,
} from '@/lib/auth/tenant-context'
import { createClient } from '@/lib/supabase/server'
import { defaultSubjectColor } from '@/lib/subject-colors'
import { BransDialog } from './brans-dialog'
import { BransPasiflestir } from './brans-pasiflestir'

type Subject = {
  id: string
  name: string
  code: string | null
  color: string | null
  course_count: number
}

export default async function BranslarPage({
  params,
}: PageProps<'/[tenant]/branslar'>) {
  const { tenant: slug } = await params
  const context = await requireTenantContext(slug)

  const canManage = hasPermission(context, 'academics.subject.manage')
  if (!canManage) {
    notFound()
  }

  const supabase = await createClient()
  const { data } = await supabase
    .from('subjects')
    .select('id, name, code, color, courses(count)')
    .eq('tenant_id', context.tenant.id)
    .eq('is_active', true)
    .order('sort_order')
    .order('name')

  const subjects: Subject[] = (data ?? []).map((s) => ({
    id: s.id,
    name: s.name,
    code: s.code,
    color: s.color,
    // courses(count) → [{ count: n }]
    course_count: (s.courses as unknown as Array<{ count: number }>)?.[0]?.count ?? 0,
  }))

  const subjectTerm = term(context, 'subject', 'Branş')

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{subjectTerm}lar</h1>
          <p className="text-sm text-muted-foreground">
            {subjects.length > 0 ? `${subjects.length} ${subjectTerm.toLocaleLowerCase('tr-TR')}` : 'Henüz tanım yok'}
          </p>
        </div>
        <BransDialog tenantSlug={slug} defaultColor={defaultSubjectColor(subjects.length)} />
      </div>

      {subjects.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-muted/20 py-16 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground ring-1 ring-border shadow-sm">
            <Library className="size-6 text-muted-foreground" />
          </span>
          <p className="font-medium">Henüz {subjectTerm.toLocaleLowerCase('tr-TR')} yok</p>
          <p className="max-w-sm text-sm text-muted-foreground">
            {subjectTerm}lar programların ve grupların temelidir. İlk {subjectTerm.toLocaleLowerCase('tr-TR')}ı ekleyerek başlayın.
          </p>
          <BransDialog tenantSlug={slug} defaultColor={defaultSubjectColor(0)} />
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {subjects.map((s) => (
            <Card key={s.id} className="transition-shadow hover:shadow-md">
              <CardContent className="flex items-center gap-3 p-4">
                <span
                  className="size-10 shrink-0 rounded-lg"
                  style={{ backgroundColor: s.color ?? defaultSubjectColor(0) }}
                  aria-hidden
                />
                <div className="min-w-0 flex-1">
                  <div className="truncate font-medium">{s.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {[s.code, s.course_count > 0 ? `${s.course_count} program` : null]
                      .filter(Boolean)
                      .join(' · ') || '—'}
                  </div>
                </div>
                <div className="flex shrink-0 items-center">
                  <BransDialog
                    tenantSlug={slug}
                    subject={s}
                    defaultColor={s.color ?? defaultSubjectColor(0)}
                    trigger="icon"
                  />
                  <BransPasiflestir tenantSlug={slug} bransId={s.id} bransAdi={s.name} />
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
