"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  Users,
  KanbanSquare,
  CheckSquare,
  Building2,
  BarChart3,
  Settings,
  Building,
  UserPlus,
  GitBranch,
  Route,
  Plug,
  CreditCard,
  Mail,
  Shield,
  ChevronDown,
  PanelLeftClose,
  PanelLeft,
  ClipboardList,
  MessageCircle,
  Bot,
  Gauge,
  SlidersHorizontal,
  BookOpen,
  Database,
  ListChecks,
  Share2,
  LifeBuoy,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Separator } from "@/components/ui/separator";
import { Button } from "@/components/ui/button";
import { useAppStore } from "@/stores/app-store";
import { useUser, hasMinRole, ROLE_LABELS } from "@/lib/user-context";
import { useState } from "react";

interface NavItem {
  title: string;
  href: string;
  icon: React.ComponentType<{ className?: string }>;
  /** Minimum role required to see this item */
  minRole?: string;
  /** Roles that should NOT see this item */
  hideForRoles?: string[];
  children?: {
    title: string;
    href: string;
    icon: React.ComponentType<{ className?: string }>;
    minRole?: string;
  }[];
}

const navigation: NavItem[] = [
  { title: "Dashboard", href: "/dashboard", icon: LayoutDashboard },
  { title: "Live Chat", href: "/inbox", icon: MessageCircle },
  {
    title: "AI Agent",
    href: "/ai-agent",
    icon: Bot,
    minRole: "ADMIN",
    children: [
      { title: "Overview", href: "/ai-agent", icon: Gauge, minRole: "ADMIN" },
      { title: "Setup", href: "/ai-agent/setup", icon: SlidersHorizontal, minRole: "ADMIN" },
      { title: "Knowledge", href: "/ai-agent/knowledge", icon: BookOpen, minRole: "ADMIN" },
      { title: "Products & Prices", href: "/ai-agent/facts", icon: Database, minRole: "ADMIN" },
      { title: "Qualification", href: "/ai-agent/qualification", icon: ListChecks, minRole: "ADMIN" },
    ],
  },
  { title: "Leads", href: "/leads", icon: Users },
  { title: "My Leads", href: "/my-leads", icon: ClipboardList, hideForRoles: ["SUPER_ADMIN"] },
  { title: "Pipeline", href: "/leads/kanban", icon: KanbanSquare, minRole: "TEAM_LEAD" },
  { title: "Tasks", href: "/tasks", icon: CheckSquare },
  { title: "Projects", href: "/projects", icon: Building2, minRole: "TEAM_LEAD" },
  { title: "Reports", href: "/reports", icon: BarChart3, minRole: "TEAM_LEAD" },
  { title: "Support", href: "/support", icon: LifeBuoy },
  {
    title: "Settings",
    href: "/settings",
    icon: Settings,
    minRole: "ADMIN",
    children: [
      { title: "Company", href: "/settings/company", icon: Building, minRole: "ADMIN" },
      { title: "Team", href: "/settings/team", icon: UserPlus, minRole: "ADMIN" },
      { title: "Pipeline", href: "/settings/pipeline", icon: GitBranch, minRole: "ADMIN" },
      { title: "Lead Statuses", href: "/settings/statuses", icon: ListChecks, minRole: "ADMIN" },
      { title: "Routing", href: "/settings/routing", icon: Route, minRole: "ADMIN" },
      { title: "Integrations", href: "/settings/integrations", icon: Plug, minRole: "ADMIN" },
      { title: "Connections", href: "/settings/connections", icon: Share2, minRole: "ADMIN" },
      { title: "Security", href: "/settings/security", icon: Shield },
      { title: "Emails", href: "/settings/emails", icon: Mail, minRole: "SUPER_ADMIN" },
      { title: "Billing", href: "/settings/billing", icon: CreditCard, minRole: "SUPER_ADMIN" },
    ],
  },
];

/**
 * Desktop sidebar — collapsible left navigation.
 * Filters menu items based on user role.
 */
export function Sidebar() {
  const pathname = usePathname();
  const { sidebarCollapsed, toggleCollapsed } = useAppStore();
  const user = useUser();
  // One open/closed flag per collapsible group (Settings, AI Agent, …) so
  // toggling one never toggles the others.
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>({
    Settings: pathname.startsWith("/settings"),
    "AI Agent": pathname.startsWith("/ai-agent"),
  });

  /** Filter nav items by role */
  const visibleNav = navigation.filter((item) => {
    if (item.minRole && !hasMinRole(user.role, item.minRole)) return false;
    if (item.hideForRoles && item.hideForRoles.includes(user.role)) return false;
    return true;
  });

  return (
    <aside
      className={cn(
        "hidden lg:flex flex-col border-r border-gray-200 bg-white transition-all duration-200",
        sidebarCollapsed ? "w-[60px]" : "w-[240px]"
      )}
    >
      {/* Logo / Brand */}
      <div className="flex items-center gap-2 px-4 h-14 border-b border-gray-200">
        {user.companyLogo ? (
          <img
            src={user.companyLogo}
            alt={user.companyName || "Company"}
            className={cn(
              "h-8 shrink-0 rounded-md object-contain",
              sidebarCollapsed ? "w-8" : "w-auto max-w-[110px]"
            )}
          />
        ) : (
          <div className="flex items-center justify-center size-8 rounded-lg bg-gray-900 text-white text-sm font-bold shrink-0">
            {(user.companyName || "B").charAt(0).toUpperCase()}
          </div>
        )}
        {!sidebarCollapsed && (
          <span className="text-sm font-semibold text-gray-900 truncate">
            {user.companyName || "Big Lead"}
          </span>
        )}
      </div>

      {/* Navigation */}
      <ScrollArea className="flex-1 min-h-0 py-2">
        <nav className="flex flex-col gap-0.5 px-2">
          {visibleNav.map((item) => {
            const isActive =
              pathname === item.href || pathname.startsWith(item.href + "/");
            const hasChildren = item.children && item.children.length > 0;

            if (hasChildren) {
              // Filter children by role too
              const visibleChildren = item.children!.filter(
                (child) => !child.minRole || hasMinRole(user.role, child.minRole)
              );

              if (visibleChildren.length === 0) return null;

              const groupOpen = !!openGroups[item.title];
              return (
                <div key={item.title}>
                  <button
                    onClick={() =>
                      setOpenGroups((g) => ({ ...g, [item.title]: !g[item.title] }))
                    }
                    className={cn(
                      "flex items-center gap-2 w-full rounded-md px-2.5 py-2 text-sm transition-colors",
                      "text-gray-600 hover:text-gray-900 hover:bg-gray-100",
                      isActive && "text-gray-900 bg-gray-100",
                      sidebarCollapsed && "justify-center px-0"
                    )}
                  >
                    <item.icon className="size-4 shrink-0" />
                    {!sidebarCollapsed && (
                      <>
                        <span className="flex-1 text-left">{item.title}</span>
                        <ChevronDown
                          className={cn(
                            "size-3.5 transition-transform",
                            groupOpen && "rotate-180"
                          )}
                        />
                      </>
                    )}
                  </button>
                  {groupOpen && !sidebarCollapsed && (
                    <div className="ml-4 mt-0.5 flex flex-col gap-0.5 border-l border-gray-200 pl-2">
                      {visibleChildren.map((child) => {
                        const childActive = pathname === child.href;
                        return (
                          <Link
                            key={child.href}
                            href={child.href}
                            className={cn(
                              "flex items-center gap-2 rounded-md px-2.5 py-1.5 text-sm transition-colors",
                              "text-gray-500 hover:text-gray-900 hover:bg-gray-50",
                              childActive &&
                                "text-gray-900 bg-gray-100 font-medium"
                            )}
                          >
                            <child.icon className="size-3.5 shrink-0" />
                            <span>{child.title}</span>
                          </Link>
                        );
                      })}
                    </div>
                  )}
                </div>
              );
            }

            return (
              <Link
                key={item.href}
                href={item.href}
                className={cn(
                  "flex items-center gap-2 rounded-md px-2.5 py-2 text-sm transition-colors",
                  "text-gray-600 hover:text-gray-900 hover:bg-gray-100",
                  isActive && "text-gray-900 bg-gray-100 font-medium",
                  sidebarCollapsed && "justify-center px-0"
                )}
              >
                <item.icon className="size-4 shrink-0" />
                {!sidebarCollapsed && <span>{item.title}</span>}
              </Link>
            );
          })}
        </nav>
      </ScrollArea>

      <Separator />

      {/* Role badge + collapse toggle */}
      <div className="p-2 space-y-1">
        {!sidebarCollapsed && (
          <div className="px-2 py-1">
            <p className="text-xs text-gray-400 truncate">{user.email}</p>
            <span className="text-[10px] font-medium text-primary bg-primary/10 px-1.5 py-0.5 rounded">
              {ROLE_LABELS[user.role] || user.role}
            </span>
          </div>
        )}
        <Button
          variant="ghost"
          size="sm"
          onClick={toggleCollapsed}
          className="w-full justify-center text-gray-500 hover:text-gray-900"
        >
          {sidebarCollapsed ? (
            <PanelLeft className="size-4" />
          ) : (
            <PanelLeftClose className="size-4" />
          )}
        </Button>
      </div>
    </aside>
  );
}
