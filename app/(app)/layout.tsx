import { requireAuth } from "@/lib/auth";
import { logout } from "../login/actions";
import { BottomNav, DesktopNav } from "@/app/NavLinks";
import { HeaderBrand } from "@/app/Brand";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  await requireAuth();
  return (
    <div className="min-h-screen">
      <header className="no-print sticky top-0 z-20 bg-linear-to-r from-choc-900 via-choc-800 to-choc-700 text-white shadow-md">
        <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-2.5">
          <HeaderBrand />
          <nav className="hidden items-center gap-1 md:flex">
            <DesktopNav />
            <form action={logout}>
              <button className="ml-2 cursor-pointer rounded-lg border border-white/25 px-3 py-1.5 text-sm font-medium text-choc-100 hover:bg-white/10">
                Sign out
              </button>
            </form>
          </nav>
          <form action={logout} className="md:hidden">
            <button className="cursor-pointer rounded-lg border border-white/25 px-3 py-1.5 text-xs font-medium text-choc-100">Sign out</button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 pt-5 pb-28 md:pt-8 md:pb-10">{children}</main>
      <BottomNav
        signOut={
          <form action={logout} className="contents">
            <button className="flex cursor-pointer flex-col items-center gap-0.5 py-2 text-[11px] font-medium text-choc-400">
              <svg viewBox="0 0 24 24" className="h-6 w-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M15 17l5-5-5-5M20 12H9M12 21H5a1 1 0 01-1-1V4a1 1 0 011-1h7" />
              </svg>
              Sign out
            </button>
          </form>
        }
      />
    </div>
  );
}
