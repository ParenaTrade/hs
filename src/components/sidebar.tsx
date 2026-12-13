"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { MENU, ITEM_ICONS } from "@/lib/menu";
import { useTheme } from "@/components/theme-provider";
import { X, Sun, Moon, Monitor } from "lucide-react";
import { initialsOf, type SessionInfo } from "@/hooks/use-session-info";

interface SidebarProps {
  open: boolean;
  onClose: () => void;
  pending?: Record<string, number>;
  operator?: SessionInfo | null;
}

/** Koyu sidebar — masaüstünde sabit, mobilde sheet. */
export function Sidebar({ open, onClose, pending = {}, operator = null }: SidebarProps) {
  const pathname = usePathname();
  const { theme, setTheme } = useTheme();

  const isActive = (href: string) =>
    href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(href + "/");

  return (
    <>
      {/* Mobil örtü */}
      <div
        className={`fixed inset-0 z-40 bg-overlay transition-opacity lg:hidden ${
          open ? "opacity-100" : "pointer-events-none opacity-0"
        }`}
        onClick={onClose}
        aria-hidden
      />

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-60 flex-col bg-sidebar text-sidebar-fg transition-transform duration-200 lg:translate-x-0 ${
          open ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {/* Logo */}
        <div className="flex h-14 items-center justify-between border-b border-sidebar-line px-4">
          <Link href="/" className="flex items-center gap-2 font-semibold tracking-tight">
            <span className="flex size-7 items-center justify-center rounded-md bg-primary text-[13px] font-bold text-primary-fg">
              H
            </span>
            <span className="text-[15px]">Heraklesbet</span>
          </Link>
          <button
            onClick={onClose}
            className="rounded-md p-1 text-sidebar-fg-muted hover:bg-sidebar-active lg:hidden"
            aria-label="Menüyü kapat"
          >
            <X className="size-4" />
          </button>
        </div>

        {/* Menü */}
        <nav className="flex-1 overflow-y-auto px-3 py-4" aria-label="Ana menü">
          {MENU.map((section) => (
            <div key={section.key} className="mb-5">
              <div className="px-2 pb-1.5 text-[10.5px] font-semibold uppercase tracking-wider text-sidebar-fg-muted">
                {section.label}
              </div>
              <ul className="space-y-0.5">
                {section.items.map((item) => {
                  const Icon = ITEM_ICONS[item.href];
                  const active = isActive(item.href);
                  const badge = item.badgeKey ? pending[item.badgeKey] ?? 0 : 0;
                  return (
                    <li key={item.href + item.label}>
                      <Link
                        href={item.href}
                        onClick={onClose}
                        aria-current={active ? "page" : undefined}
                        className={`flex items-center gap-2.5 rounded-md px-2.5 py-[7px] text-[13.5px] transition-colors ${
                          active
                            ? "bg-sidebar-active font-medium text-white"
                            : "text-sidebar-fg-muted hover:bg-sidebar-active hover:text-sidebar-fg"
                        }`}
                      >
                        {Icon && <Icon className="size-4 shrink-0" strokeWidth={active ? 2.2 : 1.8} />}
                        <span className="truncate">{item.label}</span>
                        {badge > 0 && (
                          <span className="ml-auto rounded-full bg-warning px-1.5 py-px text-[11px] font-semibold text-black">
                            {badge}
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </nav>

        {/* Tema + operatör kartı */}
        <div className="border-t border-sidebar-line px-3 py-3">
          <div
            className="mb-2 flex items-center gap-1 rounded-md bg-sidebar-2 p-1"
            role="radiogroup"
            aria-label="Tema"
          >
            {(
              [
                ["light", Sun, "Açık"],
                ["dark", Moon, "Koyu"],
                ["system", Monitor, "Sistem"],
              ] as const
            ).map(([value, Icon, label]) => (
              <button
                key={value}
                role="radio"
                aria-checked={theme === value}
                aria-label={label}
                onClick={() => setTheme(value)}
                className={`flex flex-1 items-center justify-center rounded-[5px] py-1.5 transition-colors ${
                  theme === value
                    ? "bg-sidebar-active text-white"
                    : "text-sidebar-fg-muted hover:text-sidebar-fg"
                }`}
              >
                <Icon className="size-3.5" />
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2.5 px-1">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-bold text-primary">
              {initialsOf(operator?.displayName || operator?.username || "?")}
            </span>
            <div className="min-w-0 leading-tight">
              <div className="truncate text-[13px] font-medium">
                {operator?.displayName || operator?.username || "Operatör"}
              </div>
              <div className="truncate text-[11.5px] text-sidebar-fg-muted">
                {operator?.roleLabel ?? "Operatör"}
              </div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}
