"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  ClipboardList,
  Folder,
  GraduationCap,
  Grid2x2,
  HelpCircle,
  History,
  Home,
  LogOut,
  Menu,
  Settings,
  Sparkles,
  User,
  X,
} from "lucide-react";
import { useState } from "react";
import { LogoMark } from "@/components/brand/Brand";
import { useCurrentUser } from "@/lib/hooks/useCurrentUser";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";

const NAV = [
  { href: "/dashboard", label: "Dashboard", icon: Home },
  { href: "/classroom", label: "My Classroom", icon: User },
  { href: "/assignments", label: "Assignments", icon: ClipboardList },
  { href: "/", label: "Scan & Evaluate", icon: Folder },
  { href: "/library", label: "My Library", icon: History },
];

function isActive(pathname: string, href: string) {
  if (href === "/") return pathname === "/" || pathname.startsWith("/mapping");
  return pathname === href || pathname.startsWith(href);
}

function signOut() {
  void createSupabaseBrowserClient()
    .auth.signOut()
    .then(() => window.location.assign("/login"));
}

export function AppShell({
  children,
  collapsed,
}: {
  children: React.ReactNode;
  collapsed?: boolean;
}) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const { user } = useCurrentUser();
  const mapping = pathname.startsWith("/mapping");
  const iconSidebar = collapsed || mapping;

  return (
    <div className="app-surface min-h-screen text-aivaluate-ink">
      <aside
        className={`fixed inset-y-3 left-3 z-30 hidden flex-col overflow-hidden rounded-[30px] bg-[#0b1020] text-white shadow-[0_24px_80px_-24px_rgba(11,16,32,0.6)] ring-1 ring-white/10 lg:flex ${
          iconSidebar ? "w-[84px] px-3 py-5" : "w-[268px] px-4 py-5"
        }`}
      >
        <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-gradient-to-b from-white/[0.08] to-transparent" />
        <div
          className={`relative mb-6 flex items-center ${
            iconSidebar ? "justify-center" : "gap-2.5 px-1"
          }`}
        >
          <Link href="/" aria-label="aivaluate home">
            <LogoMark />
          </Link>
          {!iconSidebar && (
            <>
              <span className="text-lg font-extrabold tracking-[-0.04em]">aivaluate</span>
              <span className="ml-auto rounded-lg p-1.5 text-white/35">
                <Grid2x2 className="h-4 w-4" />
              </span>
            </>
          )}
        </div>

        {!iconSidebar && (
          <div className="mb-6 rounded-2xl border border-white/10 bg-white/[0.06] p-3">
            <div className="flex items-center gap-2.5">
              <span className="brand-gradient flex h-8 w-8 items-center justify-center rounded-xl">
                <Sparkles className="h-4 w-4 text-white" />
              </span>
              <div className="min-w-0">
                <p className="text-xs font-semibold text-white">AI Teacher&apos;s Toolkit</p>
                <p className="mt-0.5 text-[11px] text-white/45">Grade smarter, not longer.</p>
              </div>
            </div>
          </div>
        )}

        {iconSidebar && (
          <div className="mb-6 flex justify-center">
            <span className="brand-gradient flex h-11 w-11 items-center justify-center rounded-2xl ring-4 ring-white/5">
              <Sparkles className="h-4 w-4 text-white" />
            </span>
          </div>
        )}

        <nav className="relative flex flex-1 flex-col gap-1">
          {NAV.map((item) => {
            const Icon = item.icon;
            const active = isActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                title={item.label}
                className={`group flex items-center rounded-2xl text-sm font-medium transition ${
                  iconSidebar ? "justify-center p-3" : "gap-3 px-3 py-2.5"
                } ${
                  active
                    ? "bg-white/[0.11] text-white shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]"
                    : "text-white/55 hover:bg-white/[0.06] hover:text-white"
                }`}
              >
                <Icon
                  className={`h-[18px] w-[18px] transition ${
                    active ? "text-aivaluate-orange" : "text-white/40 group-hover:text-white/70"
                  }`}
                />
                {!iconSidebar && item.label}
                {!iconSidebar && active && (
                  <span className="ml-auto h-1.5 w-1.5 rounded-full bg-aivaluate-orange" />
                )}
              </Link>
            );
          })}
        </nav>

        {iconSidebar ? (
          <div className="mt-auto flex flex-col items-center gap-3">
            <SchoolCrest small />
            <ChevronRight className="h-4 w-4 text-white/30" />
          </div>
        ) : (
          <div className="mt-auto space-y-2">
            <Link
              href="/settings"
              className="flex items-center gap-3 rounded-2xl px-3 py-2.5 text-sm text-white/55 transition hover:bg-white/[0.06] hover:text-white"
            >
              <Settings className="h-[18px] w-[18px]" />
              Settings
            </Link>
            <div className="flex items-center gap-3 rounded-2xl border border-white/10 bg-white/[0.05] px-3 py-3">
              <SchoolCrest />
              <p className="text-xs font-medium leading-snug text-white/65">
                {user?.school?.trim() || "Add your school in Settings"}
              </p>
            </div>
          </div>
        )}
      </aside>

      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button
            className="absolute inset-0 bg-black/45 backdrop-blur-sm"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
          />
          <div className="dark-mesh absolute left-0 top-0 h-full w-[290px] p-4 text-white shadow-2xl">
            <div className="mb-7 flex items-center justify-between">
              <Link href="/" className="flex items-center gap-2.5" onClick={() => setMobileOpen(false)}>
                <LogoMark />
                <span className="text-lg font-extrabold tracking-[-0.04em]">aivaluate</span>
              </Link>
              <button onClick={() => setMobileOpen(false)} className="rounded-full p-2 hover:bg-white/10">
                <X className="h-5 w-5" />
              </button>
            </div>
            <nav className="flex flex-col gap-1">
              {NAV.map((item) => {
                const Icon = item.icon;
                const active = isActive(pathname, item.href);
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setMobileOpen(false)}
                    className={`flex items-center gap-3 rounded-2xl px-3 py-3 text-sm font-medium ${
                      active ? "bg-white/10 text-white" : "text-white/60"
                    }`}
                  >
                    <Icon className={`h-5 w-5 ${active ? "text-aivaluate-orange" : ""}`} />
                    {item.label}
                  </Link>
                );
              })}
              <Link
                href="/settings"
                onClick={() => setMobileOpen(false)}
                className="mt-2 flex items-center gap-3 rounded-2xl px-3 py-3 text-sm font-medium text-white/60"
              >
                <Settings className="h-5 w-5" />
                Settings
              </Link>
            </nav>
            <button
              onClick={signOut}
              className="absolute bottom-5 left-4 right-4 flex items-center justify-center gap-2 rounded-2xl border border-white/10 bg-white/[0.06] py-3 text-sm font-semibold text-white/75"
            >
              <LogOut className="h-4 w-4" />
              Sign out
            </button>
          </div>
        </div>
      )}

      <div className={iconSidebar ? "lg:pl-[108px]" : "lg:pl-[292px]"}>
        <header className="sticky top-3 z-20 mx-3 mt-3 flex items-center justify-between rounded-[22px] border border-white/70 bg-white/80 px-4 py-3 shadow-[0_8px_30px_-12px_rgba(16,24,40,0.18)] backdrop-blur-xl lg:mx-6 lg:mt-4 lg:rounded-[26px] lg:px-7 lg:py-3.5">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="hidden rounded-full border border-gray-200/70 bg-white p-2 text-gray-600 transition hover:border-orange-200 hover:text-aivaluate-orange lg:inline-flex"
              aria-label="Back to scan"
            >
              <ChevronLeft className="h-4 w-4" />
            </Link>
            <Link href="/" className="inline-flex text-gray-700 lg:hidden" aria-label="Back to scan">
              <ChevronLeft className="h-5 w-5" />
            </Link>
            <div className="flex items-center gap-2 text-sm font-medium text-gray-700">
              <span className="hidden lg:inline-flex">
                <Folder className="h-4 w-4 text-aivaluate-orange" />
              </span>
              <span className="text-base font-extrabold tracking-[-0.04em] text-aivaluate-charcoal lg:hidden">
                aivaluate
              </span>
              <span className="hidden lg:inline">Exams</span>
            </div>
          </div>
          <div className="flex items-center gap-2.5">
            <button className="hidden rounded-full p-2 text-gray-400 transition hover:bg-gray-100 hover:text-gray-600 lg:inline-flex" aria-label="Help">
              <HelpCircle className="h-[18px] w-[18px]" />
            </button>
            <button className="relative rounded-full p-2 text-gray-500 transition hover:bg-gray-100" aria-label="Notifications">
              <Bell className="h-[18px] w-[18px]" />
              <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-aivaluate-orange ring-2 ring-white" />
            </button>
            <Link
              href="/"
              className="hidden rounded-full border border-orange-200 bg-aivaluate-peach p-2 text-aivaluate-orange transition hover:bg-orange-100 lg:inline-flex"
              aria-label="New evaluation"
            >
              <Sparkles className="h-[18px] w-[18px]" />
            </Link>
            <div className="ml-1 flex items-center gap-2 rounded-full border border-gray-200/70 bg-white py-1 pl-1 pr-2.5">
              <div className="brand-gradient flex h-8 w-8 items-center justify-center rounded-full text-xs font-black text-white">
                {(user?.displayName ?? "A").slice(0, 1).toUpperCase()}
              </div>
              <span className="hidden max-w-32 truncate text-sm font-semibold lg:inline">
                {user?.displayName ?? "Teacher"}
              </span>
              <button
                className="hidden rounded-full p-1.5 text-gray-400 transition hover:bg-gray-100 hover:text-gray-700 lg:inline-flex"
                aria-label="Sign out"
                title="Sign out"
                onClick={signOut}
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
            <button className="rounded-full p-2 text-gray-600 hover:bg-gray-100 lg:hidden" onClick={() => setMobileOpen(true)} aria-label="Open menu">
              <Menu className="h-5 w-5" />
            </button>
          </div>
        </header>
        <main className="px-3 pb-8 lg:px-6 lg:pb-10">{children}</main>
      </div>
    </div>
  );
}

function SchoolCrest({ small }: { small?: boolean }) {
  return (
    <div
      className={`flex items-center justify-center rounded-full bg-amber-400/10 ring-1 ring-amber-300/30 ${
        small ? "h-8 w-8" : "h-10 w-10"
      }`}
    >
      <GraduationCap className={`${small ? "h-4 w-4" : "h-5 w-5"} text-amber-300`} />
    </div>
  );
}
