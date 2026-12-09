import { notFound } from 'next/navigation'
import { ListMusic } from 'lucide-react'

import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from '@/components/ui/table'
import { hasPermission, requireFeature, requireTenantContext, term } from '@/lib/auth/tenant-context'
import { createClient } from '@/lib/supabase/server'
import { formatDate } from '@/lib/format'
import { istanbulDateKey } from '@/lib/schedule'
import { cn } from '@/lib/utils'
import { EserDialog } from './eser-dialog'
import { EserVerDialog } from './eser-ver-dialog'
import { DurumSecici, EserDurum, OgrenciFiltre, RepertuvarKaydiSil } from './repertuvar-aksiyonlar'

type Piece = {
  id: string
  title: string
  composer: string | null
  subject_id: string | null
  level_id: string | null
  notes: string | null
  is_active: boolean
}

export default async function RepertuvarPage({ params, searchParams }: PageProps<'/[tenant]/gelisim/repertuvar'>) {
  const { tenant: slug } = await params
  const sp = await searchParams
  const context = await requireTenantContext(slug)
  if (!hasPermission(context, 'music_progress.record.read')) notFound()
  requireFeature(context, 'music_progress.repertoire')

  const canCatalog = hasPermission(context, 'music_progress.catalog.manage')
  const canRecord = hasPermission(context, 'music_progress.record.manage')
  const subjectLabel = term(context, 'subject', 'Branş')

  const rawQ = sp.ogrenci
  const q = (Array.isArray(rawQ) ? rawQ[0] : rawQ)?.trim().slice(0, 80) ?? ''
  // ilike joker karakterlerini kaçır
  const likeQ = q.replace(/[\\%_]/g, (c) => `\\${c}`)

  const supabase = await createClient()
  const [piecesRes, subjectsRes, levelsRes, studentsRes, staffRes, activeRes] = await Promise.all([
    supabase.from('repertoire_pieces').select('id, title, composer, subject_id, level_id, notes, is_active')
      .eq('tenant_id', context.tenant.id).order('title'),
    supabase.from('subjects').select('id, name').eq('tenant_id', context.tenant.id).eq('is_active', true).order('name'),
    supabase.from('music_levels').select('id, scale_name, name').eq('tenant_id', context.tenant.id)
      .order('scale_name').order('sort_order'),
    supabase.from('students').select('id, full_name').eq('tenant_id', context.tenant.id).is('deleted_at', null).order('full_name'),
    supabase.from('staff').select('id, full_name').eq('tenant_id', context.tenant.id).is('deleted_at', null).order('full_name'),
    supabase.from('student_repertoire').select('piece_id')
      .eq('tenant_id', context.tenant.id).in('status', ['assigned', 'learning']),
  ])

  const pieces = (piecesRes.data ?? []) as Piece[]
  const subjects = (subjectsRes.data ?? []).map((s) => ({ id: s.id, name: s.name }))
  const levelRows = levelsRes.data ?? []
  const levelOptions = levelRows.map((l) => ({ id: l.id, name: `${l.scale_name} · ${l.name}` }))
  const students = (studentsRes.data ?? []).map((s) => ({ id: s.id, name: s.full_name ?? '—' }))
  const staff = (staffRes.data ?? []).map((s) => ({ id: s.id, name: s.full_name ?? '—' }))

  const subjectName = new Map(subjects.map((s) => [s.id, s.name]))
  const levelName = new Map(levelOptions.map((l) => [l.id, l.name]))
  const studentName = new Map(students.map((s) => [s.id, s.name]))
  const staffName = new Map(staff.map((s) => [s.id, s.name]))
  const pieceById = new Map(pieces.map((p) => [p.id, p]))

  const working = new Map<string, number>()
  for (const r of activeRes.data ?? []) working.set(r.piece_id, (working.get(r.piece_id) ?? 0) + 1)

  // Öğrenci repertuvarı (isteğe bağlı ad filtresi, sunucu tarafında ilike)
  let assignments: {
    id: string; student_id: string; piece_id: string; status: string
    started_on: string; completed_on: string | null; teacher_id: string | null
  }[] = []
  {
    let studentIds: string[] | null = null
    if (q) {
      const { data } = await supabase.from('students').select('id')
        .eq('tenant_id', context.tenant.id).is('deleted_at', null).ilike('full_name', `%${likeQ}%`).limit(200)
      studentIds = (data ?? []).map((s) => s.id)
    }
    if (studentIds === null || studentIds.length > 0) {
      let query = supabase.from('student_repertoire')
        .select('id, student_id, piece_id, status, started_on, completed_on, teacher_id')
        .eq('tenant_id', context.tenant.id)
        .order('started_on', { ascending: false }).limit(500)
      if (studentIds) query = query.in('student_id', studentIds)
      const { data } = await query
      assignments = data ?? []
    }
  }

  const byStudent = new Map<string, typeof assignments>()
  for (const a of assignments) {
    const arr = byStudent.get(a.student_id) ?? []
    arr.push(a)
    byStudent.set(a.student_id, arr)
  }
  const groups = [...byStudent.entries()]
    .map(([sid, items]) => ({ sid, name: studentName.get(sid) ?? '—', items }))
    .sort((a, b) => a.name.localeCompare(b.name, 'tr-TR'))

  const activePieces = pieces.filter((p) => p.is_active).map((p) => ({
    id: p.id, name: p.composer ? `${p.title} — ${p.composer}` : p.title,
  }))
  const today = istanbulDateKey(new Date())

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold">Repertuvar</h1>
          <p className="text-sm text-muted-foreground">
            {pieces.length > 0 ? `${pieces.length} eser` : 'Henüz eser yok'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {canRecord && activePieces.length > 0 && (
            <EserVerDialog tenantSlug={slug} today={today} students={students} pieces={activePieces} staff={staff} />
          )}
          {canCatalog && <EserDialog tenantSlug={slug} subjects={subjects} levels={levelOptions} subjectLabel={subjectLabel} />}
        </div>
      </div>

      {pieces.length === 0 ? (
        <div className="flex flex-col items-center justify-center gap-3 rounded-xl border border-dashed bg-muted/20 py-16 text-center">
          <span className="flex size-14 items-center justify-center rounded-2xl bg-muted text-muted-foreground ring-1 ring-border shadow-sm">
            <ListMusic className="size-6 text-muted-foreground" />
          </span>
          <p className="font-medium">Henüz eser yok</p>
          <p className="max-w-md text-sm text-muted-foreground">
            Eser kataloğunuzu oluşturun; eserleri öğrencilere verip çalışma durumlarını takip edin.
          </p>
          {canCatalog && <EserDialog tenantSlug={slug} subjects={subjects} levels={levelOptions} subjectLabel={subjectLabel} />}
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border shadow-xs">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/40">
                <TableHead>Eser</TableHead>
                <TableHead className="hidden sm:table-cell">{subjectLabel}</TableHead>
                <TableHead className="hidden sm:table-cell">Seviye</TableHead>
                <TableHead className="text-center">Çalışan</TableHead>
                {canCatalog && <TableHead className="text-right">İşlem</TableHead>}
              </TableRow>
            </TableHeader>
            <TableBody>
              {pieces.map((p) => (
                <TableRow key={p.id} className={cn(!p.is_active && 'opacity-60')}>
                  <TableCell>
                    <div className="font-medium">{p.title}</div>
                    <div className="text-xs text-muted-foreground">{p.composer || '—'}</div>
                  </TableCell>
                  <TableCell className="hidden sm:table-cell text-sm text-muted-foreground">
                    {p.subject_id ? subjectName.get(p.subject_id) ?? '—' : '—'}
                  </TableCell>
                  <TableCell className="hidden sm:table-cell text-sm text-muted-foreground">
                    {p.level_id ? levelName.get(p.level_id) ?? '—' : '—'}
                  </TableCell>
                  <TableCell className="text-center">
                    <Badge variant="outline" className="tabular-nums">{working.get(p.id) ?? 0}</Badge>
                    {!p.is_active && <Badge variant="outline" className="ml-1 text-[0.6rem]">Pasif</Badge>}
                  </TableCell>
                  {canCatalog && (
                    <TableCell>
                      <div className="flex items-center justify-end gap-1.5">
                        <EserDialog tenantSlug={slug} eser={p} subjects={subjects} levels={levelOptions} subjectLabel={subjectLabel} trigger="icon" />
                        <EserDurum tenantSlug={slug} eserId={p.id} aktif={p.is_active} />
                      </div>
                    </TableCell>
                  )}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Öğrenci repertuvarı */}
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-sm font-medium text-muted-foreground">Öğrenci repertuvarı</h2>
          <OgrenciFiltre tenantSlug={slug} varsayilan={q} />
        </div>
        {groups.length === 0 ? (
          <p className="rounded-lg border border-dashed py-8 text-center text-sm text-muted-foreground">
            {q ? 'Aramanıza uyan kayıt yok.' : 'Henüz öğrenciye eser verilmedi.'}
          </p>
        ) : (
          <div className="grid gap-4 lg:grid-cols-2">
            {groups.map((g) => (
              <Card key={g.sid}>
                <CardHeader><CardTitle className="text-base">{g.name}</CardTitle></CardHeader>
                <CardContent className="flex flex-col divide-y">
                  {g.items.map((a) => {
                    const piece = pieceById.get(a.piece_id)
                    return (
                      <div key={a.id} className="flex flex-wrap items-center gap-2 py-2.5 first:pt-0 last:pb-0">
                        <div className="min-w-0 flex-1">
                          <div className="text-sm font-medium">{piece?.title ?? '—'}</div>
                          <div className="text-xs text-muted-foreground">
                            {formatDate(a.started_on)}
                            {a.completed_on && ` → ${formatDate(a.completed_on)}`}
                            {a.teacher_id && ` · ${staffName.get(a.teacher_id) ?? '—'}`}
                          </div>
                        </div>
                        <DurumSecici tenantSlug={slug} kayitId={a.id} durum={a.status} disabled={!canRecord} />
                        {canRecord && <RepertuvarKaydiSil tenantSlug={slug} kayitId={a.id} />}
                      </div>
                    )
                  })}
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}
