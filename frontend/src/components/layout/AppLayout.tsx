import type { ElementType } from "react";
import { NavLink, Outlet } from "react-router-dom";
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
  ROLES_DASHBOARD,
  ROLES_FIDELES,
  ROLES_FINANCES,
  ROLES_PARAMETRES,
  ROLES_PRESENCES,
  ROLES_RAPPORTS,
  ROLES_CULTES_LECTURE,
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

type NavItem = { to: string; label: string; icon: ElementType; roles: Role[] };

const nav: NavItem[] = [
  { to: "/dashboard", label: "Tableau de bord", icon: LayoutDashboard, roles: ROLES_DASHBOARD },
  { to: "/fideles", label: "Fidèles", icon: Users, roles: ROLES_FIDELES },
  { to: "/departements", label: "Départements", icon: Building2, roles: ROLES_FIDELES },
  { to: "/cultes", label: "Cultes", icon: Church, roles: ROLES_CULTES_LECTURE },
  { to: "/presences", label: "Présences", icon: ClipboardList, roles: ROLES_PRESENCES },
  { to: "/finances", label: "Finances", icon: Wallet, roles: ROLES_FINANCES },
  { to: "/activites", label: "Activités", icon: CalendarDays, roles: ROLES_DASHBOARD },
  { to: "/annonces", label: "Annonces", icon: Megaphone, roles: ROLES_DASHBOARD },
  { to: "/rapports", label: "Rapports", icon: FileText, roles: ROLES_RAPPORTS },
  { to: "/parametres", label: "Paramètres", icon: Settings, roles: ROLES_PARAMETRES },
];

export function AppLayout() {
  const { user } = useAuth();
  const role = user?.role;

  const filtered = nav.filter((n) => roleCan(role, n.roles));

  return (
    <div className="flex min-h-screen bg-muted/40">
      <aside className="hidden w-64 flex-col border-r border-border bg-cma-navy text-white md:flex">
        <div className="flex items-center gap-2 p-6">
          <div className="h-10 w-10 rounded-full bg-cma-gold/90 text-cma-navy flex items-center justify-center font-bold text-sm">
            CMA
          </div>
          <div>
            <p className="font-semibold leading-tight">ChurchBassam</p>
            <p className="text-xs text-white/70">Grand-Bassam</p>
          </div>
        </div>
        <Separator className="bg-white/20" />
        <nav className="flex flex-1 flex-col gap-1 p-3">
          {filtered.map((item) => (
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
              <item.icon className="h-4 w-4" />
              {item.label}
            </NavLink>
          ))}
        </nav>
      </aside>
      <div className="flex flex-1 flex-col">
        <header className="flex h-14 items-center justify-between border-b border-border bg-white px-4 md:px-8">
          <div>
            <h1 className="text-sm font-semibold text-cma-navy md:text-base">
              Communauté Missionnaire et Apostolique — Grand-Bassam
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <Button variant="ghost" size="icon" className="text-cma-navy" aria-label="Notifications">
              <Bell className="h-5 w-5" />
            </Button>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button variant="outline" className="border-cma-navy/20 text-cma-navy">
                  {user?.email ?? "…"}
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem disabled className="text-xs text-muted-foreground">
                  Rôle : {user?.role}
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </div>
        </header>
        <main className="flex-1 p-4 md:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
