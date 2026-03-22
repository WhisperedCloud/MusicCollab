"use client";

import ProtectedRoute from "@/components/ProtectedRoute";
import { useAuth } from "@/lib/context/AuthContext";
import { LogOut, Music, LayoutDashboard, Settings } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { user, logout } = useAuth();
  const pathname = usePathname();

  return (
    <ProtectedRoute>
      <div className="flex min-h-screen bg-background text-foreground">
        {/* Sidebar */}
        <aside className="w-64 border-r border-border glass flex flex-col z-10 hidden md:flex">
          <div className="p-6 flex items-center gap-3">
            <div className="p-2 bg-primary/20 rounded-lg text-primary shadow-[0_0_15px_rgba(139,92,246,0.3)]">
              <Music size={24} />
            </div>
            <span className="text-xl font-bold tracking-tight">CollabMusic</span>
          </div>

          <nav className="flex-1 px-4 py-6 space-y-2">
            <Link 
              href="/dashboard"
              className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${
                pathname === '/dashboard' ? 'bg-primary/20 text-primary font-medium' : 'hover:bg-surface-hover text-foreground/70'
              }`}
            >
              <LayoutDashboard size={20} />
              Projects
            </Link>
            <Link 
              href="/dashboard/settings"
              className={`flex items-center gap-3 px-4 py-3 rounded-xl transition-all ${
                pathname === '/dashboard/settings' ? 'bg-primary/20 text-primary font-medium' : 'hover:bg-surface-hover text-foreground/70'
              }`}
            >
              <Settings size={20} />
              Settings
            </Link>
          </nav>

          <div className="p-4 border-t border-border">
            <div className="flex items-center gap-3 px-4 py-3 mb-2">
              <div className="w-10 h-10 rounded-full bg-secondary text-white flex items-center justify-center font-bold text-lg">
                {user?.email?.[0].toUpperCase() || 'U'}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">{user?.email}</p>
              </div>
            </div>
            <button 
              onClick={logout}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 rounded-xl hover:bg-red-500/10 hover:text-red-500 transition-all text-foreground/70 font-medium"
            >
              <LogOut size={18} />
              Sign Out
            </button>
          </div>
        </aside>

        {/* Main Content */}
        <main className="flex-1 overflow-y-auto relative p-8">
          <div className="absolute top-0 right-0 w-96 h-96 bg-primary/5 rounded-full blur-3xl -z-10 pointer-events-none" />
          {children}
        </main>
      </div>
    </ProtectedRoute>
  );
}
