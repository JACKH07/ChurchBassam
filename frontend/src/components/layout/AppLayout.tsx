import type { ElementType } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import {
  LayoutDashboard,
  Users,
  Building2,
  Church,
  ClipboardList,
  Wallet,
  CalendarDays,
  Megaphone,
  FileText,
  Settings,
  Bell,
} from "lucide-react";
import { useAuth } from "@/store/auth";
import {
  roleCan,
  ROLES_ACTIVITES_LECTURE,
  ROLES_DASHBOARD,
  ROLES_FIDELES,
  ROLES_FINANCES,
  ROLES_PARAMETRES,
  ROLES_PRESENCES,
  ROLES_RAPPORTS,
  ROLES_CULTES_MENU,
  ROLES_ANNONCES_GESTION,
  type Role,
} from "@/api/client";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Separator } from "@/components/ui/separator";
import { cn } from "@/lib/utils";
import { CommunauteBanner } from "@/components/layout/CommunauteBanner";
import { MobileBottomNav, MobileMenuButton } from "@/components/layout/MobileNav";

type NavItem = { to: string; label: string; icon: ElementType; roles: Role[] };

const nav: NavItem[] = [
  { to: "/dashboard", label: "Tableau de bord", icon: LayoutDashboard, roles: ROLES_DASHBOARD },
  { to: "/fideles", label: "Fidèles", icon: Users, roles: ROLES_FIDELES },
  { to: "/departements", label: "Départements", icon: Building2, roles: ROLES_FIDELES },
  { to: "/cultes", label: "Cultes", icon: Church, roles: ROLES_CULTES_MENU },
  { to: "/presences", label: "Présences", icon: ClipboardList, roles: ROLES_PRESENCES },
  { to: "/finances", label: "Finances", icon: Wallet, roles: ROLES_FINANCES },
  { to: "/activites", label: "Activités", icon: CalendarDays, roles: ROLES_ACTIVITES_LECTURE },
  { to: "/annonces", label: "Annonces", icon: Megaphone, roles: ROLES_ANNONCES_GESTION },
  { to: "/rapports", label: "Rapports", icon: FileText, roles: ROLES_RAPPORTS },
  { to: "/parametres", label: "Paramètres", icon: Settings, roles: ROLES_PARAMETRES },
];

function SidebarNav({ items }: { items: NavItem[] }) {
  return (
    <nav className="flex flex-1 flex-col gap-1 p-3">
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) =>
            cn(
              "flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors",
              isActive
                ? "bg-white/15 text-cma-gold"
                : "text-white/85 hover:bg-white/10"
            )
          }
        >
          <item.icon className="h-4 w-4 shrink-0" />
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}

export function AppLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const role = user?.role;

  const filtered = nav.filter((n) => roleCan(role, n.roles));
  const mobileItems = filtered.map(({ to, label, icon }) => ({ to, label, icon }));

  return (
    <div className="flex min-h-[100dvh] min-w-0 bg-muted/40">
      <aside className="hidden w-64 shrink-0 flex-col border-r border-border bg-cma-navy text-white md:flex">
        <div className="flex items-center gap-2 p-6">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cma-gold/90 text-sm font-bold text-cma-navy">
            CMA
          </div>
          <div className="min-w-0">
            <p className="font-semibold leading-tight">ChurchBassam</p>
            <p className="text-xs text-white/70">Grand-Bassam</p>
          </div>
        </div>
        <Separator className="bg-white/20" />
        <SidebarNav items={filtered} />
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex min-h-14 shrink-0 items-center gap-2 border-b border-border bg-white px-3 py-2 sm:px-4 md:px-8">
          <MobileMenuButton items={mobileItems} />
          <div className="min-w-0 flex-1">
            <h1 className="truncate text-sm font-semibold text-cma-navy sm:text-base md:hidden">
              CMA Grand-Bassam
            </h1>
            <h1 className="hidden text-base font-semibold text-cma-navy md:block">
              Communauté Missionnaire et Apostolique — Grand-Bassam
            </h1>
          </div>
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <Button
              variant="ghost"
              size="icon"
              className="text-cma-navy"
              aria-label="Notifications"
            >
              <Bell className="h-5 w-5" />
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  variant="outline"
                  className="max-w-[7.5rem] truncate border-cma-navy/20 px-2 text-cma-navy sm:max-w-[12rem] sm:px-4 md:max-w-none"
                >
                  <span className="truncate">{user?.email ?? "…"}</span>
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="max-w-[min(100vw-2rem,20rem)]">
                <DropdownMenuItem disabled className="text-xs text-muted-foreground">
                  Rôle : {user?.role}
                </DropdownMenuItem>
                {user?.communauteZone ? (
                  <DropdownMenuItem disabled className="text-xs text-muted-foreground">
                    Communauté : {user.communauteZone}
                  </DropdownMenuItem>
                ) : null}
                <DropdownMenuItem
                  onClick={() => {
                    const r = user?.role;
                    const after =
                      r === "SUPER_ADMIN"
                        ? "/super-admin/login"
                        : r === "PASTEUR"
                          ? "/pasteur/login"
                          : r === "SECRETAIRE"
                            ? "/secretaire/login"
                            : r === "TRESORIER"
                              ? "/tresorier/login"
                              : "/staff/login";
                    logout();
                    navigate(after, { replace: true });
                  }}
                >
                  Déconnexion
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <CommunauteBanner />
        <main className="app-main flex-1 p-3 sm:p-4 md:p-8">
          <Outlet />
        </main>
      </div>
      <MobileBottomNav items={mobileItems} />
    </div>
  );
}
