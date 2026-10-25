'use client'

import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { GraduationCap, LayoutDashboard } from 'lucide-react'

import { buildNavigation } from '@/lib/modules/registry'
import type { TenantContext } from '@/lib/auth/types'
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
} from '@/components/ui/sidebar'

type Props = {
  /**
   * Tüm kiracı bağlamı (JSON, serialize edilebilir). Menü burada, istemci
   * tarafında üretiliyor: Lucide ikonları React bileşeni olduğu için sunucudan
   * prop olarak geçirilemez ("Only plain objects can be passed..."). Bağlam düz
   * veri olduğundan sınırı sorunsuz geçer, ikonlar burada çözülür.
   */
  context: TenantContext
}

export function KenarMenu({ context }: Props) {
  const pathname = usePathname()
  const tenantName = context.tenant.name
  const tenantSlug = context.tenant.slug
  const groups = buildNavigation(context)

  const isActive = (href: string) =>
    pathname === href || pathname.startsWith(`${href}/`)

  return (
    <Sidebar collapsible="icon">
      <SidebarHeader>
        <SidebarMenu>
          <SidebarMenuItem>
            <SidebarMenuButton render={<Link href={`/${tenantSlug}`} />} size="lg">
              <span className="flex aspect-square size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm ring-1 ring-primary-border/60">
                <GraduationCap className="size-4" />
              </span>
              <span className="grid flex-1 text-left leading-tight">
                <span className="truncate font-medium">{tenantName}</span>
                <span className="truncate text-xs text-muted-foreground">
                  DersYap
                </span>
              </span>
            </SidebarMenuButton>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarHeader>

      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupContent>
            <SidebarMenu>
              <SidebarMenuItem>
                <SidebarMenuButton
                  render={<Link href={`/${tenantSlug}`} />}
                  isActive={pathname === `/${tenantSlug}`}
                  tooltip="Genel Bakış"
                >
                  <LayoutDashboard />
                  <span>Genel Bakış</span>
                </SidebarMenuButton>
              </SidebarMenuItem>
            </SidebarMenu>
          </SidebarGroupContent>
        </SidebarGroup>

        {groups.map((group) => (
          <SidebarGroup key={group.code}>
            <SidebarGroupLabel>{group.label}</SidebarGroupLabel>
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => (
                  <SidebarMenuItem key={item.href}>
                    <SidebarMenuButton
                      render={<Link href={item.href} />}
                      isActive={isActive(item.href)}
                      tooltip={item.label}
                    >
                      <item.icon />
                      <span>{item.label}</span>
                    </SidebarMenuButton>
                  </SidebarMenuItem>
                ))}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarRail />
    </Sidebar>
  )
}
