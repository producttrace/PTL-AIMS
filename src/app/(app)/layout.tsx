import { Suspense } from "react";
import Form from "next/form";
import { Search } from "lucide-react";
import { AppSidebar } from "@/components/app-sidebar";
import { ThemeToggle } from "@/components/theme-toggle";
import { UserMenu } from "@/components/user-menu";
import { Input } from "@/components/ui/input";
import { Separator } from "@/components/ui/separator";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { Skeleton } from "@/components/ui/skeleton";
import { canRegisterAssets } from "@/lib/assets/permissions";
import { currentUser } from "@/lib/session";
import { signOutAction } from "./actions";

/** Staff app shell: sidebar, top bar with search, theme toggle and user menu (DESIGN.md, Layout). */
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <SidebarProvider>
      <Suspense fallback={<AppSidebar canRegister={false} signOutAction={signOutAction} />}>
        <RoleAwareSidebar />
      </Suspense>
      <SidebarInset className="min-w-0">
        <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b border-border bg-background/95 px-3 backdrop-blur md:px-4">
          <SidebarTrigger className="size-10" />
          <Separator orientation="vertical" className="mr-1 h-5!" />
          <Form action="/assets" className="relative max-w-sm flex-1" role="search">
            <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              name="q"
              type="search"
              placeholder="Search assets or AST-…"
              aria-label="Search assets by name, Asset ID or department"
              className="h-10 pl-9"
            />
          </Form>
          <div className="ml-auto flex items-center gap-1">
            <ThemeToggle />
            <Suspense fallback={<Skeleton className="h-10 w-24 rounded-full" />}>
              <AccountMenu />
            </Suspense>
          </div>
        </header>
        <div className="mx-auto w-full max-w-6xl flex-1 space-y-6 px-4 py-6 md:px-6 md:py-8 lg:px-8">{children}</div>
      </SidebarInset>
    </SidebarProvider>
  );
}

async function RoleAwareSidebar() {
  const user = await currentUser();
  return <AppSidebar canRegister={user ? canRegisterAssets(user.role) : false} signOutAction={signOutAction} />;
}

async function AccountMenu() {
  const user = await currentUser();
  if (!user) return null;
  return <UserMenu name={user.name ?? "Signed in"} email={user.email ?? ""} role={user.role} signOutAction={signOutAction} />;
}
