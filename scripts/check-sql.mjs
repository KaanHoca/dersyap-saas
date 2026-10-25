#!/usr/bin/env node
/**
 * Migration dosyalarını Postgres'in kendi ayrıştırıcısıyla kontrol eder.
 *
 * Bu bir veritabanı testi değil: yazım hatalarını, kapanmamış parantezleri ve
 * geçersiz sözdizimini veritabanına dokunmadan yakalar. Anlamsal hatalar
 * (olmayan tabloya referans, yanlış kolon adı) ancak gerçek veritabanında
 * ortaya çıkar; onun için `supabase db push` gerekiyor.
 */
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { loadModule, parse, formatSqlError, hasSqlDetails } from 'libpg-query'

const MIGRATIONS_DIR = 'supabase/migrations'

await loadModule()

const files = (await readdir(MIGRATIONS_DIR)).filter((f) => f.endsWith('.sql')).sort()

if (files.length === 0) {
  console.error('Migration dosyası bulunamadı.')
  process.exit(1)
}

let failed = 0

for (const file of files) {
  const path = join(MIGRATIONS_DIR, file)
  const sql = await readFile(path, 'utf8')

  try {
    const result = await parse(sql)
    const statementCount = result.stmts?.length ?? 0
    console.log(`  ✓ ${file}  (${statementCount} ifade)`)
  } catch (error) {
    failed++
    console.error(`  ✗ ${file}`)
    if (hasSqlDetails(error)) {
      console.error(formatSqlError(error, sql, { filename: path }))
    } else {
      console.error(`    ${error.message}`)
    }
  }
}

console.log()
if (failed > 0) {
  console.error(`${failed} dosyada sözdizimi hatası var.`)
  process.exit(1)
}
console.log(`${files.length} migration dosyasının tamamı geçerli.`)
