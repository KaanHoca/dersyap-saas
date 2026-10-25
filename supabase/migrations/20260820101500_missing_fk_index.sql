-- =============================================================================
-- DersYap — Eksik yabancı anahtar indeksi
-- =============================================================================
-- Supabase performans denetimi on adet indekssiz yabancı anahtar bildirdi.
-- Dokuzu denetim alanı (created_by, recorded_by, uploaded_by, cancelled_by,
-- accepted_by, invited_by): bunlar "kim yaptı" bilgisini taşır, sorgu filtresi
-- olarak kullanılmazlar. İndekslemek her yazma işlemine maliyet ekler ve
-- karşılığında pratikte hiçbir sorguyu hızlandırmaz — bilinçli olarak
-- eklenmiyorlar. (Bir kullanıcı silindiğinde bu tablolar taranır ama bu
-- yılda birkaç kez olan bir işlem.)
--
-- invitations.branch_id farklı: "şubeye göre bekleyen davetler" gerçek bir
-- sorgu ve şube filtresi kullanıcı arayüzünde yer alacak.
-- =============================================================================

create index invitations_branch_id_idx on public.invitations (branch_id)
  where branch_id is not null;
