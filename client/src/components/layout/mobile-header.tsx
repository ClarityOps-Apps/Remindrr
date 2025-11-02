import { useState } from "react";
import { useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";

const getNavigation = (isAdmin: boolean) => {
  const baseNavigation = [
    { name: "Dashboard", href: "/dashboard", icon: "fas fa-home" },
    { name: "Contacts", href: "/contacts", icon: "fas fa-users" },
    { name: "Import Prospects", href: "/import-prospects", icon: "fas fa-upload" },
    { name: "Message Drafts", href: "/message-drafts", icon: "fas fa-envelope-open-text" },
    { name: "Reminders", href: "/reminders", icon: "fas fa-bell" },
    { name: "Activity", href: "/activity", icon: "fas fa-chart-line" },
    { name: "Settings", href: "/settings", icon: "fas fa-cog" },
  ];

  if (isAdmin) {
    baseNavigation.push({ name: "Admin", href: "/admin", icon: "fas fa-shield-alt" });
  }

  return baseNavigation;
};

export default function MobileHeader() {
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const [location, setLocation] = useLocation();
  const { user, isAdmin, logout } = useAuth();
  const navigation = getNavigation(!!isAdmin);

  const getInitials = (firstName?: string, lastName?: string) => {
    if (!firstName && !lastName) return "U";
    return `${firstName?.[0] || ""}${lastName?.[0] || ""}`.toUpperCase();
  };

  const handleLogout = async () => {
    await logout();
  };

  const handleNavClick = (href: string) => {
    setLocation(href);
    setIsMobileMenuOpen(false);
  };

  return (
    <>
      {/* Mobile Header */}
      <header className="lg:hidden bg-card border-b border-border p-4 flex items-center justify-between sticky top-0 z-20">
        <button
          onClick={() => setIsMobileMenuOpen(true)}
          className="p-2 hover:bg-muted rounded-lg"
          data-testid="button-open-menu"
        >
          <i className="fas fa-bars"></i>
        </button>
        <h1 className="text-lg font-semibold">Remindrr™</h1>
        <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center">
          <span className="text-primary-foreground font-medium text-sm" data-testid="mobile-user-initials">
            {getInitials((user as any)?.firstName, (user as any)?.lastName)}
          </span>
        </div>
      </header>

      {/* Mobile Menu Overlay */}
      {isMobileMenuOpen && (
        <div
          className="fixed inset-0 bg-black bg-opacity-50 z-40 lg:hidden"
          onClick={() => setIsMobileMenuOpen(false)}
          data-testid="mobile-overlay"
        />
      )}
      
      {/* Mobile Menu */}
      <nav
        className={`fixed left-0 top-0 h-full w-64 bg-card border-r border-border z-50 lg:hidden transition-transform duration-300 ease-in-out ${
          isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
        data-testid="mobile-menu"
      >
        <div className="p-4">
          <div className="flex items-center justify-between mb-8">
            <h2 className="text-lg font-semibold">Remindrr™</h2>
            <button
              onClick={() => setIsMobileMenuOpen(false)}
              className="p-2 hover:bg-muted rounded-lg"
              data-testid="button-close-menu"
            >
              <i className="fas fa-times"></i>
            </button>
          </div>
          
          <ul className="space-y-2 mb-8">
            {navigation.map((item) => {
              const isActive = location === item.href || (item.href === "/dashboard" && (location === "/" || location === "/dashboard"));
              return (
                <li key={item.name}>
                  <button
                    onClick={() => handleNavClick(item.href)}
                    className={`w-full flex items-center p-3 rounded-lg transition-colors text-left ${
                      isActive
                        ? "bg-primary text-primary-foreground font-medium"
                        : "hover:bg-muted"
                    }`}
                    data-testid={`mobile-nav-${item.name.toLowerCase()}`}
                  >
                    <i className={`${item.icon} mr-3`}></i>
                    {item.name}
                  </button>
                </li>
              );
            })}
          </ul>

          <div className="border-t border-border pt-4">
            <div className="flex items-center space-x-3 mb-4">
              <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center">
                <span className="text-primary-foreground font-medium text-sm">
                  {getInitials((user as any)?.firstName, (user as any)?.lastName)}
                </span>
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium truncate">
                  {(user as any)?.firstName || (user as any)?.lastName ? `${(user as any)?.firstName || ""} ${(user as any)?.lastName || ""}`.trim() : "User"}
                </p>
                <p className="text-xs text-muted-foreground truncate">
                  {(user as any)?.email || ""}
                </p>
              </div>
            </div>
            <button
              onClick={handleLogout}
              className="w-full flex items-center p-2 hover:bg-muted rounded-lg text-left"
              data-testid="button-mobile-logout"
            >
              <i className="fas fa-sign-out-alt mr-3"></i>
              Sign Out
            </button>
          </div>
        </div>
      </nav>
    </>
  );
}
