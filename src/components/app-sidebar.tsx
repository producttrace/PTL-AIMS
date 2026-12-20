"use client";

import { Suspense } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Boxes, Building2, LayoutTemplate, LogOut, PlusCircle, ScanLine, type LucideIcon } from "lucide-react";
import { PtlMark } from "@/components/ptl-mark";
import {
  Sidebar,
  SidebarContent,
  SidebarGroup,
  SidebarGroupContent,
  SidebarFooter,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuBadge,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  useSidebar,
} from "@/components/ui/sidebar";

type NavItem = { href: string; label: string; icon: LucideIcon; match: (path: string) => boolean; registrarOnly?: boolean };

const NAV: NavItem[] = [
  {
    href: "/assets",
    label: "Assets",
    icon: Boxes,
    match: (p) => p === "/assets" || (p.startsWith("/assets/") && !p.startsWith("/assets/new")),
  },
  { href: "/assets/new", label: "Register asset", icon: PlusCircle, match: (p) => p.startsWith("/assets/new"), registrarOnly: true },
  { href: "/templates", label: "Templates", icon: LayoutTemplate, match: (p) => p.startsWith("/templates") },
  { href: "/lists", label: "Departments & locations", icon: Building2, match: (p) => p.startsWith("/lists"), registrarOnly: true },
];

/** `canRegister` hides "Register asset" from roles that cannot use it (false until the session is read). */
export function AppSidebar({ canRegister, signOutAction }: { canRegister: boolean; signOutAction: () => Promise<void> }) {
  return (
    <Sidebar collapsible="icon">
      <SidebarHeader className="h-14 justify-center border-b border-sidebar-border">
        <Link href="/" className="flex items-center rounded-md px-1 outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          <PtlMark withName className="group-data-[collapsible=icon]:[&>span:last-child]:hidden" />
        </Link>
      </SidebarHeader>
      <SidebarContent>
        <SidebarGroup>
          <SidebarGroupLabel>Asset office</SidebarGroupLabel>
          <SidebarGroupContent>
            {/* The current path is request data: the menu renders without a highlight until it is known. */}
            <Suspense fallback={<NavMenu pathname={null} canRegister={canRegister} />}>
              <ActiveNavMenu canRegister={canRegister} />
            </Suspense>
          </SidebarGroupContent>
        </SidebarGroup>
      </SidebarContent>
      <SidebarFooter className="border-t border-sidebar-border">
        <SidebarMenu>
          <SidebarMenuItem>
            <form action={signOutAction}>
              <SidebarMenuButton type="submit" tooltip="Sign out" size="lg" className="h-11">
                <LogOut />
                <span>Sign out</span>
              </SidebarMenuButton>
            </form>
          </SidebarMenuItem>
        </SidebarMenu>
      </SidebarFooter>
      <SidebarRail />
    </Sidebar>
  );
}

function ActiveNavMenu({ canRegister }: { canRegister: boolean }) {
  return <NavMenu pathname={usePathname()} canRegister={canRegister} />;
}

function NavMenu({ pathname, canRegister }: { pathname: string | null; canRegister: boolean }) {
  const { setOpenMobile } = useSidebar();
  return (
    <SidebarMenu>
      {NAV.filter((item) => canRegister || !item.registrarOnly).map((item) => (
        <SidebarMenuItem key={item.href}>
          <SidebarMenuButton
            asChild
            isActive={pathname !== null && item.match(pathname)}
            tooltip={item.label}
            size="lg"
            className="h-11"
          >
            <Link href={item.href} onClick={() => setOpenMobile(false)}>
              <item.icon />
              <span>{item.label}</span>
            </Link>
          </SidebarMenuButton>
        </SidebarMenuItem>
      ))}
      <SidebarMenuItem>
        <SidebarMenuButton disabled tooltip="Scan (coming soon)" size="lg" className="h-11" aria-disabled>
          <ScanLine />
          <span>Scan</span>
        </SidebarMenuButton>
        <SidebarMenuBadge className="text-muted-foreground">Soon</SidebarMenuBadge>
      </SidebarMenuItem>
    </SidebarMenu>
  );
}
