import { useState, type ElementType } from "react";
import { NavLink } from "react-router-dom";
import { Menu } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import { Sheet, SheetContent, SheetTrigger } from "@/components/ui/sheet";

export type MobileNavItem = {
  to: string;
  label: string;
  icon: ElementType;
};

function NavLinks({ items, onNavigate }: { items: MobileNavItem[]; onNavigate?: () => void }) {
  return (
    <nav className="flex flex-col gap-1 p-3">
      {items.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              "flex items-center gap-3 rounded-md px-3 py-2.5 text-sm font-medium transition-colors",
              isActive
                ? "bg-white/15 text-cma-gold"
                : "text-white/85 hover:bg-white/10"
            )
          }
        >
          <item.icon className="h-5 w-5 shrink-0" />
          {item.label}
        </NavLink>
      ))}
    </nav>
  );
}

/** Bouton menu (tiroir) — à placer dans l’en-tête. */
export function MobileMenuButton({ items }: { items: MobileNavItem[] }) {
  const [open, setOpen] = useState(false);

  return (
    <Sheet open={open} onOpenChange={setOpen}>
      <SheetTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="shrink-0 text-cma-navy md:hidden"
          aria-label="Ouvrir le menu"
        >
          <Menu className="h-6 w-6" />
        </Button>
      </SheetTrigger>
      <SheetContent side="left" className="p-0">
        <div className="flex items-center gap-2 p-5 pr-12">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-cma-gold/90 text-sm font-bold text-cma-navy">
            CMA
          </div>
          <div className="min-w-0">
            <p className="font-semibold leading-tight">ChurchBassam</p>
            <p className="text-xs text-white/70">Grand-Bassam</p>
          </div>
        </div>
        <Separator className="bg-white/20" />
        <NavLinks items={items} onNavigate={() => setOpen(false)} />
      </SheetContent>
    </Sheet>
  );
}

/** Barre fixe en bas — à placer au niveau racine du layout (pas dans l’en-tête). */
export function MobileBottomNav({ items }: { items: MobileNavItem[] }) {
  const bottomItems = items.slice(0, 5);
  if (bottomItems.length === 0) return null;

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-50 flex border-t border-border bg-white shadow-[0_-4px_12px_rgba(0,0,0,0.08)] md:hidden"
      style={{
        height: "var(--mobile-nav-offset)",
        paddingBottom: "env(safe-area-inset-bottom, 0px)",
      }}
      aria-label="Navigation principale"
    >
      {bottomItems.map((item) => (
        <NavLink
          key={item.to}
          to={item.to}
          className={({ isActive }) =>
            cn(
              "flex h-full min-h-0 flex-1 flex-col items-center justify-center gap-0.5 px-1 pt-1.5 text-[10px] font-medium leading-tight",
              isActive ? "text-cma-gold" : "text-cma-navy/70"
            )
          }
        >
          <item.icon className="h-5 w-5 shrink-0" />
          <span className="max-w-full truncate text-center">{item.label.split(" ")[0]}</span>
        </NavLink>
      ))}
    </nav>
  );
}

/** @deprecated Utiliser MobileMenuButton + MobileBottomNav dans AppLayout */
export function MobileNav({ items }: { items: MobileNavItem[] }) {
  return (
    <>
      <MobileMenuButton items={items} />
      <MobileBottomNav items={items} />
    </>
  );
}
