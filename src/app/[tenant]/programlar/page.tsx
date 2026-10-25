import { notFound } from 'next/navigation'
import { Clock, GraduationCap, Layers, Wallet } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  hasPermission,
  requireTenantContext,
  term,
} from '@/lib/auth/tenant-context'
import { createClient } from '@/lib/supabase/server'
import { formatCurrency } from '@/lib/format'
import { hasFeature } from '@/lib/modules/features'
import { ProgramDialog } from './program-dialog'
import { ProgramPasiflestir } from './program-pasiflestir'

type Program = {
  id: string
  name: string
  code: string | null
  subject_id: string | null
  level: string | null
  description: string | null
  duration_weeks: number | null
  total_sessions: number | null
  session_minutes: number | null
  default_fee: number | null
  subjects: { name: string; color: string | null } | null
  group_count: number
}

export default async function ProgramlarPage({
  params,
}: PageProps<'/[tenant]/programlar'>) {
  const { tenant: slug } = await params
  const context = await requireTenantContext(slug)

  if (!hasPermission(context, 'academics.course.manage')) {
    notFound()
  }

  const supabase = await createClient()

  // Programlar + branş bilgisi + aktif grup sayısı; branş listesi (dialog için)
  const [programsRes, subjectsRes] = await Promise.all([
    supabase
      .from('courses')
      .select(
        'id, name, code, subject_id, level, description, duration_weeks, total_sessions, session_minutes, default_fee, subjects(name, color), class_groups(count)',
      )
      .eq('tenant_id', context.tenant.id)
      .eq('is_active', true)
      .order('name'),
    supabase
      .from('subjects')
      .select('id, name')
      .eq('tenant_id', context.tenant.id)
      .eq('is_active', true)
      .order('name'),
  ])

  const programs: Program[] = (programsRes.data ?? []).map((p) => ({
    ...p,
    subjects: p.subjects as unknown as { name: string; color: string | null } | null,
    group_count:
      (p.class_groups as unknown as Array<{ count: number }>)?.[0]?.count ?? 0,
  }))
  const brans = hasFeature(context, 'academics.subjects')
  const ucret = hasFeature(context, 'academics.course_fee')
  const subjects = subjectsRes.data ?? []

  const courseTerm = term(context, 'course', 'Program')
  const subjectTerm = term(context, 'subject', 'Branş')
  const groupTerm = term(context, 'class_group', 'Grup')
  const currency = context.tenant.currency

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">{courseTerm}lar</h1>
          <p className="text-sm text-muted-foreground">
            {programs.length > 0 ? `${programs.length} ${courseTerm.toLocaleLowerCase('tr-TR')}` : 'Henüz tanım yok'}
          </p>
        </div>
        <ProgramDialog
          tenantSlug={slug}
          subjects={subjects}
          showSubject={brans}
          showFee={ucret}
          courseTerm={courseTerm}
          subjectTerm={subjectTerm}
        />
      </div>

      {programs.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-muted/20 py-16 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground ring-1 ring-border shadow-sm">
            <GraduationCap className="size-6 text-muted-foreground" />
          </span>
          <p className="font-medium">Henüz {courseTerm.toLocaleLowerCase('tr-TR')} yok</p>
          <p className="max-w-md text-sm text-muted-foreground">
            {courseTerm}lar, {groupTerm.toLocaleLowerCase('tr-TR')} açarken kullanılan şablonlardır:
            süre, ders sayısı ve ücret burada bir kez tanımlanır.
          </p>
          <ProgramDialog
            tenantSlug={slug}
            subjects={subjects}
            showSubject={brans}
            showFee={ucret}
            courseTerm={courseTerm}
            subjectTerm={subjectTerm}
          />
        </div>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {programs.map((p) => (
            <Card key={p.id}>
              <CardHeader className="flex flex-row items-start justify-between gap-2 space-y-0">
                <div className="flex items-start gap-2.5">
                  <span
                    className="mt-0.5 size-3 shrink-0 rounded-full"
                    style={{ backgroundColor: p.subjects?.color ?? 'var(--muted-foreground)' }}
                    aria-hidden
                  />
                  <div>
                    <CardTitle className="text-base">{p.name}</CardTitle>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {[brans && p.subjects?.name, p.level].filter(Boolean).join(' · ') || '—'}
                    </p>
                  </div>
                </div>
                <div className="flex shrink-0 items-center">
                  <ProgramDialog
                    tenantSlug={slug}
                    subjects={subjects}
                    showSubject={brans}
                    showFee={ucret}
                    program={p}
                    courseTerm={courseTerm}
                    subjectTerm={subjectTerm}
                    trigger="icon"
                  />
                  <ProgramPasiflestir tenantSlug={slug} programId={p.id} programAdi={p.name} />
                </div>
              </CardHeader>
              <CardContent className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm text-muted-foreground">
                {p.session_minutes && (
                  <span className="inline-flex items-center gap-1.5">
                    <Clock className="size-3.5" />
                    {p.session_minutes} dk
                    {p.total_sessions ? ` × ${p.total_sessions}` : ''}
                  </span>
                )}
                {ucret && p.default_fee != null && (
                  <span className="inline-flex items-center gap-1.5">
                    <Wallet className="size-3.5" />
                    {formatCurrency(p.default_fee, currency)}
                  </span>
                )}
                {p.group_count > 0 && (
                  <Badge variant="outline" className="gap-1 border-primary/20 bg-primary/15 text-primary-accent">
                    <Layers className="size-3" />
                    {p.group_count} {groupTerm.toLocaleLowerCase('tr-TR')}
                  </Badge>
                )}
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  )
}
