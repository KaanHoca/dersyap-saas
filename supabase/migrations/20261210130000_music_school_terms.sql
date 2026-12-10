-- =============================================================================
-- DersYap — Müzik kursu terimleri: "Enstrüman" → "Bölüm"
-- =============================================================================
-- Müzik kursları çoğu zaman bale, resim gibi dersler de veriyor; "Enstrüman"
-- bunları kapsamıyor. Branş karşılığı "Bölüm", program karşılığı "Program".
-- Terimler get_tenant_context'te sektörden okunduğu için mevcut kurumlara da
-- hemen yansır. Enstrüman kiralama modülünün adı değişmez.
-- =============================================================================

update public.tenant_types
set terminology = terminology || '{"subject": "Bölüm", "course": "Program"}'::jsonb
where code = 'music_school';
