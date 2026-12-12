"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { cn } from "@/lib/utils";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@/components/ui/avatar";
import {
  HoverCard,
  HoverCardContent,
  HoverCardTrigger,
} from "@/components/ui/hover-card";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { useState } from "react";
import { Badge } from "@/components/ui/badge";
import { useCustomers } from "@/hooks/useCustomers";
import { useFeatureFlags } from "@/hooks/useFeatureFlags";
import {
  ChartColumnBig,
  ChevronLeft,
  ChevronRight,
  Cog,
  HandCoins,
  LogOut,
  Users,
} from "lucide-react";
import { BrandLogo } from "@/components/BrandLogo";
import {
  avatarInitials,
  deriveFirstName,
} from "@/lib/name";

const navItems = [
  {
    href: "/dashboard",
    icon: ChartColumnBig,
    label: "Dashboard",
    exact: true,
  },
  {
    href: "/customers",
    icon: Users,
    label: "Customers",
    exact: false,
  },
  {
    href: "/collection",
    icon: HandCoins,
    label: "Collection",
    exact: false,
    flag: "collection" as const,
  },
  {
    href: "/settings",
    icon: Cog,
    label: "Settings",
    exact: false,
  },
];

export function AppSidebar() {
  const pathname = usePathname();
  const { user, signOut } = useAuth();
  const router = useRouter();
  const { data: customers } = useCustomers();
  const { isEnabled } = useFeatureFlags();
  const [collapsed, setCollapsed] = useState(false);
  const [identityOpen, setIdentityOpen] = useState(false);

  const handleSignOut = async () => {
    await signOut();
    toast.success("Signed out successfully");
    router.push("/login");
  };

  const initials = avatarInitials(user?.email);

  const firstName = deriveFirstName(user?.name, user?.email);
  // Card header shows the full name when present, else the email local-part.
  const displayName = user?.name?.trim() || firstName;

  const isActive = (href: string, exact: boolean) => {
    if (exact) return pathname === href;
    return pathname === href || pathname.startsWith(href + "/");
  };

  return (
    <aside
      className={cn(
        "flex flex-col h-screen sticky top-0 bg-sidebar border-r border-sidebar-border shrink-0 transition-all duration-300 ease-in-out relative",
        collapsed ? "w-16" : "w-64",
      )}
    >
      {/* Logo */}
      <div
        className={cn(
          "h-14 flex items-center border-b border-sidebar-border relative",
          collapsed ? "justify-center" : "justify-between px-3",
        )}
      >
        <div
          className={cn(
            "flex items-center gap-3 min-w-0",
            collapsed && "justify-center",
          )}
        >
          <BrandLogo size={36} className="shrink-0" />
          {!collapsed && (
            <span className="text-base font-bold text-sidebar-foreground tracking-tight whitespace-nowrap">
              Ledger<span className="text-brand-text">-X</span>
            </span>
          )}
        </div>
      </div>

      {/* Collapse/Expand toggle - outer middle edge */}
      <div className="absolute top-1/2 -translate-y-1/2 right-0 z-10">
        <Tooltip delayDuration={0}>
          <TooltipTrigger asChild>
            <button
              onClick={() => setCollapsed(!collapsed)}
              className={cn(
                "flex items-center justify-center",
                "w-5 h-10 rounded-r-md",
                "bg-sidebar text-sidebar-foreground/30",
                "hover:bg-sidebar-accent hover:text-sidebar-foreground",
                "transition-all duration-200 cursor-pointer",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-1 focus-visible:ring-offset-sidebar",
              )}
              aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            >
              {collapsed ? (
                <ChevronRight className="w-2.5 h-2.5" />
              ) : (
                <ChevronLeft className="w-2.5 h-2.5" />
              )}
            </button>
          </TooltipTrigger>
          <TooltipContent side="right">
            {collapsed ? "Expand" : "Collapse"}
          </TooltipContent>
        </Tooltip>
      </div>

      {/* Nav */}
      <nav
        aria-label="Main navigation"
        className={cn("flex-1 py-3 space-y-0.5", collapsed ? "px-0" : "px-2")}
      >
        {/* Section label */}
        {!collapsed && (
          <p className="text-xs font-semibold uppercase tracking-widest text-sidebar-foreground/75 px-2 pb-1 pt-1">
            Main
          </p>
        )}

        {navItems
          .filter((item) => !item.flag || isEnabled(item.flag))
          .map(({ href, icon: Icon, label, exact }) => {
            const active = isActive(href, exact);
            const isCustomers = href === "/customers";
            return (
            <Tooltip key={href} delayDuration={0}>
              <TooltipTrigger asChild>
                <Link
                  href={href}
                  className={cn(
                    "flex items-center gap-3 px-2.5 py-2 rounded-lg transition-all duration-150 group relative",
                    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                    collapsed && "justify-center px-0",
                    active
                      ? "bg-primary/10 text-sidebar-foreground font-semibold"
                      : "text-sidebar-foreground/75 hover:bg-sidebar-accent hover:text-sidebar-foreground",
                  )}
                  aria-current={active ? "page" : undefined}
                >
                  {/* Active indicator bar */}
                  {active && (
                    <span className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 bg-primary rounded-full" />
                  )}

                  <Icon
                    className={cn(
                      "w-4 h-4 shrink-0",
                      active ? "text-brand-text" : "",
                    )}
                  />

                  {!collapsed && (
                    <>
                      <span className="text-sm font-medium flex-1">
                        {label}
                      </span>
                      {isCustomers && customers && customers.length > 0 && (
                        <Badge
                          className={cn(
                            "text-xs px-1.5 py-0 h-4 font-semibold",
                            active
                              ? "bg-primary/15 text-sidebar-foreground border-primary/30"
                              : "bg-muted text-muted-foreground border-border",
                          )}
                          variant="outline"
                        >
                          {customers.length}
                        </Badge>
                      )}
                      {active && (
                        <ChevronRight className="w-3 h-3 opacity-40" />
                      )}
                    </>
                  )}
                </Link>
              </TooltipTrigger>
              <TooltipContent
                side="right"
                className={collapsed ? "" : "hidden"}
              >
                {label}
              </TooltipContent>
            </Tooltip>
          );
          })}
      </nav>

      {/* Profile section at bottom */}
      <div
        className={cn(
          "border-t border-sidebar-border",
          collapsed ? "p-0" : "p-2",
        )}
      >
        <HoverCard open={identityOpen} onOpenChange={setIdentityOpen}>
          <HoverCardTrigger asChild>
            <button
              type="button"
              onClick={() => setIdentityOpen((open) => !open)}
              aria-expanded={identityOpen}
              className={cn(
                "flex items-center gap-2.5 w-full px-2 py-2 rounded-lg hover:bg-sidebar-accent transition-all group text-left",
                "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring",
                collapsed && "justify-center",
              )}
            >
              <Avatar className="w-7 h-7 shrink-0 border border-primary/30">
                {user?.image && <AvatarImage src={user.image} alt="" />}
                <AvatarFallback className="bg-gradient-brand text-primary-foreground text-xs font-bold">
                  {initials}
                </AvatarFallback>
              </Avatar>
              {!collapsed && (
                <span className="text-xs font-semibold text-sidebar-foreground truncate">
                  {firstName}
                </span>
              )}
              <span className="sr-only">{collapsed ? `${firstName}, ` : " "}account details</span>
            </button>
          </HoverCardTrigger>
          <HoverCardContent
            align={collapsed ? "start" : "end"}
            side={collapsed ? "right" : "top"}
            className="w-64 p-0"
          >
            <div className="flex items-center gap-3 px-4 py-3 border-b border-border">
              <Avatar>
                {user?.image && <AvatarImage src={user.image} alt={displayName} />}
                <AvatarFallback className="bg-gradient-brand text-primary-foreground text-sm font-bold">
                  {initials}
                </AvatarFallback>
              </Avatar>
              <div className="flex flex-col min-w-0">
                <p className="text-sm font-semibold text-foreground truncate">
                  {displayName}
                </p>
                <p className="text-xs text-muted-foreground truncate">
                  {user?.email}
                </p>
              </div>
            </div>
            <div className="p-1.5">
              <button
                onClick={handleSignOut}
                className="flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-sm text-destructive hover:bg-destructive/10 focus:bg-destructive/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring cursor-pointer"
              >
                <LogOut className="w-4 h-4" />
                Sign out
              </button>
            </div>
          </HoverCardContent>
        </HoverCard>
      </div>
    </aside>
  );
}
