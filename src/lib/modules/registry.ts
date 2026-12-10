import {
  BarChart3,
  Banknote,
  BookOpen,
  Briefcase,
  Bus,
  ClipboardList,
  HeartHandshake,
  Building2,
  CalendarClock,
  CalendarOff,
  Guitar,
  MessagesSquare,
  Music,
  Package,
  PartyPopper,
  ListMusic,
  Medal,
  FileText,
  UserRoundCheck,
  PieChart,
  CalendarDays,
  CalendarRange,
  ClipboardCheck,
  GraduationCap,
  Layers,
  Library,
  Megaphone,
  MonitorSmartphone,
  Receipt,
  Settings,
  Target,
  UserPlus,
  TrendingUp,
  UserRound,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react'

import type { TenantContext } from '@/lib/auth/types'
import type { FeatureCode } from '@/lib/modules/features'

export type NavItem = {
  label: string
  /** Kurum slug'ından sonraki yol. Boş string kurum ana sayfası demek. */
  path: string
  icon: LucideIcon
  /** Bu izinlerden en az biri yoksa menüde görünmez. */
  permissions?: string[]
  /** Kurum tipine göre değişen etiket için terminoloji anahtarı. */
  termKey?: keyof TenantContext['terminology']
  /** Bu özellik kapalıysa menüde görünmez. */
  feature?: FeatureCode
}

export type ModuleDefinition = {
  code: string
  label: string
  icon: LucideIcon
  items: NavItem[]
}

/**
 * Kod tarafındaki modül kaydı.
 *
 * Veritabanındaki `modules` tablosu hangi modülün açık olduğunu söyler; burası
 * o modülün hangi ekranlardan oluştuğunu söyler. İkisi `code` üzerinden
 * eşleşir. Yeni bir modül eklemek: migration'a bir satır, buraya bir tanım.
 */
export const MODULE_REGISTRY: ModuleDefinition[] = [
  {
    code: 'crm',
    label: 'Aday',
    icon: UserPlus,
    items: [
      {
        label: 'Aday ve Ön Kayıt',
        path: '/aday',
        icon: UserPlus,
        permissions: ['crm.lead.read'],
      },
    ],
  },
  {
    code: 'students',
    label: 'Öğrenciler',
    icon: Users,
    items: [
      {
        label: 'Öğrenci Listesi',
        path: '/ogrenciler',
        icon: Users,
        permissions: ['students.student.read'],
      },
      {
        label: 'Veliler',
        path: '/veliler',
        icon: UserRound,
        permissions: ['students.guardian.read'],
        feature: 'students.guardians',
      },
    ],
  },
  {
    code: 'academics',
    label: 'Eğitim',
    icon: Library,
    items: [
      {
        label: 'Bireysel Dersler',
        path: '/bireysel',
        icon: UserRoundCheck,
        permissions: ['academics.enrollment.manage', 'scheduling.session.read'],
        feature: 'academics.private_lessons',
      },
      {
        label: 'Sınıf ve Gruplar',
        path: '/gruplar',
        icon: Layers,
        termKey: 'class_group',
        permissions: ['academics.class_group.manage', 'students.student.read'],
      },
      {
        label: 'Programlar',
        path: '/programlar',
        icon: GraduationCap,
        permissions: ['academics.course.manage'],
      },
      {
        label: 'Branşlar',
        path: '/branslar',
        icon: Library,
        permissions: ['academics.subject.manage'],
        feature: 'academics.subjects',
      },
      {
        label: 'Derslikler',
        path: '/derslikler',
        icon: Building2,
        permissions: ['academics.classroom.manage'],
        feature: 'academics.classrooms',
      },
    ],
  },
  {
    code: 'scheduling',
    label: 'Takvim',
    icon: CalendarDays,
    items: [
      {
        label: 'Haftalık Çizelge',
        path: '/cizelge',
        icon: CalendarRange,
        permissions: ['scheduling.session.read'],
      },
      {
        label: 'Ders Programı',
        path: '/takvim',
        icon: CalendarDays,
        permissions: ['scheduling.session.read'],
      },
      {
        label: 'Yoklama',
        path: '/yoklama',
        icon: ClipboardCheck,
        permissions: ['scheduling.attendance.read', 'scheduling.attendance.record'],
        feature: 'scheduling.attendance',
      },
      {
        label: 'Telafi Bekleyenler',
        path: '/takvim/telafi',
        icon: CalendarClock,
        permissions: ['scheduling.session.manage'],
        feature: 'scheduling.makeup',
      },
      {
        label: 'Tatil Günleri',
        path: '/takvim/tatiller',
        icon: CalendarOff,
        permissions: ['scheduling.session.manage'],
      },
      {
        label: 'Ders Raporu',
        path: '/takvim/rapor',
        icon: PieChart,
        permissions: ['reports.dashboard.read'],
      },
    ],
  },
  {
    code: 'finance',
    label: 'Finans',
    icon: Wallet,
    items: [
      {
        label: 'Tahsilat',
        path: '/tahsilat',
        icon: Receipt,
        permissions: ['finance.payment.read'],
      },
      {
        label: 'Sözleşmeler',
        path: '/sozlesmeler',
        icon: Wallet,
        permissions: ['finance.contract.read'],
      },
    ],
  },
  {
    code: 'performance',
    label: 'Değerlendirme',
    icon: TrendingUp,
    items: [
      {
        label: 'Sınavlar',
        path: '/sinavlar',
        icon: TrendingUp,
        permissions: ['performance.exam.manage', 'performance.result.read'],
      },
    ],
  },
  {
    code: 'communication',
    label: 'İletişim',
    icon: Megaphone,
    items: [
      {
        label: 'Duyurular',
        path: '/duyurular',
        icon: Megaphone,
        permissions: ['communication.announcement.manage'],
        feature: 'communication.announcements',
      },
      {
        label: 'Mesajlar',
        path: '/mesajlar',
        icon: MessagesSquare,
        permissions: ['communication.message.send'],
      },
      {
        label: 'Mesaj Şablonları',
        path: '/mesajlar/sablonlar',
        icon: FileText,
        permissions: ['communication.announcement.manage'],
        feature: 'communication.auto_notifications',
      },
    ],
  },
  {
    code: 'portal',
    label: 'Portal',
    icon: MonitorSmartphone,
    items: [
      {
        label: 'Portal Erişimleri',
        path: '/portal-erisimleri',
        icon: MonitorSmartphone,
        permissions: ['portal.access.manage'],
      },
    ],
  },
  {
    code: 'reports',
    label: 'Raporlar',
    icon: BarChart3,
    items: [
      {
        label: 'Raporlar',
        path: '/raporlar',
        icon: BarChart3,
        permissions: ['reports.dashboard.read'],
      },
    ],
  },
  {
    code: 'hr',
    label: 'Personel',
    icon: Briefcase,
    items: [
      {
        label: 'Personel',
        path: '/personel',
        icon: Briefcase,
        permissions: ['hr.staff.manage'],
      },
    ],
  },
  {
    code: 'homework',
    label: 'Ödevler',
    icon: ClipboardList,
    items: [
      { label: 'Ödevler', path: '/odevler', icon: ClipboardList, permissions: ['homework.assignment.read'] },
    ],
  },
  {
    code: 'mock_exams',
    label: 'Denemeler',
    icon: Target,
    items: [
      { label: 'Deneme Analizi', path: '/denemeler', icon: Target, permissions: ['mock_exams.result.read'] },
    ],
  },
  {
    code: 'transport',
    label: 'Servis',
    icon: Bus,
    items: [
      { label: 'Servis ve Ulaşım', path: '/servisler', icon: Bus, permissions: ['transport.route.read'] },
    ],
  },
  {
    code: 'library',
    label: 'Kütüphane',
    icon: BookOpen,
    items: [
      { label: 'Kütüphane', path: '/kutuphane', icon: BookOpen, permissions: ['library.book.read'] },
    ],
  },
  {
    code: 'guidance',
    label: 'Rehberlik',
    icon: HeartHandshake,
    items: [
      { label: 'Rehberlik', path: '/rehberlik', icon: HeartHandshake, permissions: ['guidance.session.read'] },
    ],
  },
  {
    code: 'payroll',
    label: 'Hak Ediş',
    icon: Banknote,
    items: [
      { label: 'Öğretmen Hak Ediş', path: '/hakedis', icon: Banknote, permissions: ['payroll.earning.read'] },
    ],
  },
  {
    code: 'lesson_packages',
    label: 'Paketler',
    icon: Package,
    items: [
      { label: 'Ders Paketleri', path: '/paketler', icon: Package, permissions: ['lesson_packages.package.read'] },
      {
        label: 'Ders Başı Ücret',
        path: '/paketler/ders-basi',
        icon: Receipt,
        permissions: ['lesson_packages.billing.manage'],
        feature: 'lesson_packages.pay_per_lesson',
      },
    ],
  },
  {
    code: 'music_progress',
    label: 'Gelişim',
    icon: Music,
    items: [
      {
        label: 'Seviyeler',
        path: '/gelisim',
        icon: Music,
        permissions: ['music_progress.record.read'],
        feature: 'music_progress.levels',
      },
      {
        label: 'Repertuvar',
        path: '/gelisim/repertuvar',
        icon: ListMusic,
        permissions: ['music_progress.record.read'],
        feature: 'music_progress.repertoire',
      },
      {
        label: 'Müzik Sınavları',
        path: '/gelisim/sinavlar',
        icon: Medal,
        permissions: ['music_progress.record.read'],
        feature: 'music_progress.exams',
      },
    ],
  },
  {
    code: 'events',
    label: 'Etkinlikler',
    icon: PartyPopper,
    items: [
      { label: 'Etkinlik ve Konserler', path: '/etkinlikler', icon: PartyPopper, permissions: ['events.event.read'] },
    ],
  },
  {
    code: 'instrument_rental',
    label: 'Enstrümanlar',
    icon: Guitar,
    items: [
      { label: 'Enstrüman Kiralama', path: '/enstrumanlar', icon: Guitar, permissions: ['instrument_rental.instrument.read'] },
    ],
  },
  {
    code: 'core',
    label: 'Kurum',
    icon: Settings,
    items: [
      {
        label: 'Ayarlar',
        path: '/ayarlar',
        icon: Settings,
        permissions: [
          'core.tenant.update',
          'core.member.manage',
          'core.role.manage',
          'core.module.manage',
        ],
      },
    ],
  },
]

export type NavGroup = {
  code: string
  label: string
  icon: LucideIcon
  items: Array<NavItem & { href: string; label: string }>
}

/**
 * Kullanıcının göreceği menüyü üretir.
 *
 * Üç filtre uygulanır: modül kurumda açık mı, ekranın bağlı olduğu özellik
 * açık mı, kullanıcının o ekran için izni var mı. Biri sağlanmayan hiçbir
 * bağlantı menüde görünmez — kullanıcıya
 * tıklayınca "yetkiniz yok" diyen bir menü göstermek kötü bir deneyim.
 */
export function buildNavigation(context: TenantContext): NavGroup[] {
  const enabledModules = new Set(context.modules.map((module) => module.code))
  const permissions = new Set(context.permissions)
  const features = new Set<string>(context.features)

  return MODULE_REGISTRY.filter((module) => enabledModules.has(module.code))
    .map((module) => {
      const items = module.items
        .filter(
          (item) =>
            (!item.feature || features.has(item.feature)) &&
            (!item.permissions ||
              item.permissions.some((permission) => permissions.has(permission))),
        )
        .map((item) => ({
          ...item,
          // Kurum tipine göre etiket: "Sınıf ve Gruplar" yerine spor okulunda
          // "Takımlar" yazması ürünün o sektöre ait hissettirmesini sağlıyor.
          label: item.termKey
            ? (context.terminology[item.termKey] ?? item.label)
            : item.label,
          href: `/${context.tenant.slug}${item.path}`,
        }))

      return { code: module.code, label: module.label, icon: module.icon, items }
    })
    .filter((group) => group.items.length > 0)
}
