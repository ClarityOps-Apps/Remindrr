import { useLocation } from "wouter";
import { useAuth } from "@/hooks/useAuth";
import { useState } from "react";

const getNavigation = (isAdmin: boolean) => {
  const baseNavigation = [
    { name: "Dashboard", href: "/dashboard", icon: "fas fa-home" },
    { name: "Contacts", href: "/contacts", icon: "fas fa-users" },
    { 
      name: "Reminders", 
      icon: "fas fa-bell", 
      isExpandable: true,
      subItems: [
        { name: "Active", href: "/reminders/active", icon: "fas fa-list" },
        { name: "Create", href: "/reminders/create", icon: "fas fa-plus" },
        { name: "Templates", href: "/reminders/templates", icon: "fas fa-bookmark" }
      ]
    },
    { name: "Activity", href: "/activity", icon: "fas fa-chart-line" },
    { name: "Settings", href: "/settings", icon: "fas fa-cog" },
  ];

  if (isAdmin) {
    baseNavigation.push({ name: "Admin", href: "/admin", icon: "fas fa-shield-alt" });
  }

  return baseNavigation;
};

export default function Sidebar() {
  const [location, setLocation] = useLocation();
  const { user, isAdmin, logout } = useAuth();
  const [expandedItems, setExpandedItems] = useState<string[]>([]);
  const navigation = getNavigation(!!isAdmin);

  const toggleExpanded = (itemName: string) => {
    setExpandedItems(prev => 
      prev.includes(itemName) 
        ? prev.filter(name => name !== itemName)
        : [...prev, itemName]
    );
  };

  const isItemExpanded = (itemName: string) => expandedItems.includes(itemName);

  const isRemindersActive = location.startsWith('/reminders');

  const getInitials = (firstName?: string, lastName?: string) => {
    if (!firstName && !lastName) return "U";
    return `${firstName?.[0] || ""}${lastName?.[0] || ""}`.toUpperCase();
  };

  const handleLogout = async () => {
    await logout();
  };

  return (
    <aside className="hidden lg:fixed lg:left-0 lg:top-0 lg:h-full lg:w-64 lg:bg-card lg:border-r lg:border-border lg:flex lg:flex-col lg:z-30">
      <div className="p-6">
        <h1 className="text-2xl font-bold text-primary">Remindrr™</h1>
        <p className="text-sm text-muted-foreground mt-1">Never forget again.</p>
      </div>
      
      <nav className="flex-1 px-4" data-testid="sidebar-navigation">
        <ul className="space-y-2">
          {navigation.map((item) => {
            const isActive = item.href ? (location === item.href || (item.href === "/dashboard" && (location === "/" || location === "/dashboard"))) : false;
            const isExpanded = isItemExpanded(item.name);
            
            // Debug logging
            if (item.name === "Activity") {
              console.log(`🐛 Activity Debug: location="${location}", item.href="${item.href}", isActive=${isActive}`);
            }
            
            return (
              <li key={item.name}>
                {item.isExpandable ? (
                  <>
                    <button
                      onClick={() => toggleExpanded(item.name)}
                      className={`w-full flex items-center justify-between p-3 rounded-lg transition-colors text-left ${
                        isRemindersActive
                          ? "bg-primary text-primary-foreground font-medium"
                          : "hover:bg-muted"
                      }`}
                      data-testid={`nav-${item.name.toLowerCase()}`}
                    >
                      <div className="flex items-center">
                        <i className={`${item.icon} mr-3`}></i>
                        {item.name}
                      </div>
                      <i className={`fas fa-chevron-${isExpanded ? 'down' : 'right'} text-sm`}></i>
                    </button>
                    {isExpanded && (
                      <ul className="ml-6 mt-2 space-y-1">
                        {item.subItems?.map((subItem) => {
                          const isSubActive = location === subItem.href;
                          return (
                            <li key={subItem.name}>
                              <button
                                onClick={() => setLocation(subItem.href)}
                                className={`w-full flex items-center p-2 rounded-lg transition-colors text-left text-sm ${
                                  isSubActive
                                    ? "bg-primary/20 text-primary font-medium"
                                    : "hover:bg-muted"
                                }`}
                                data-testid={`nav-${subItem.name.toLowerCase()}`}
                              >
                                <i className={`${subItem.icon} mr-3 text-xs`}></i>
                                {subItem.name}
                              </button>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </>
                ) : (
                  <button
                    onClick={() => setLocation(item.href!)}
                    className={`w-full flex items-center p-3 rounded-lg transition-colors text-left ${
                      isActive
                        ? "bg-primary/20 text-foreground font-medium"
                        : "hover:bg-muted"
                    }`}
                    data-testid={`nav-${item.name.toLowerCase()}`}
                  >
                    <i className={`${item.icon} mr-3`}></i>
                    {item.name}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      </nav>
      
      <div className="p-4 border-t border-border">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 bg-primary rounded-full flex items-center justify-center">
            <span className="text-primary-foreground font-medium text-sm" data-testid="user-initials">
              {getInitials((user as any)?.firstName, (user as any)?.lastName)}
            </span>
          </div>
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium truncate" data-testid="user-name">
              {(user as any)?.firstName || (user as any)?.lastName ? `${(user as any)?.firstName || ""} ${(user as any)?.lastName || ""}`.trim() : "User"}
            </p>
            <p className="text-xs text-muted-foreground truncate" data-testid="user-email">
              {(user as any)?.email || ""}
            </p>
          </div>
          <button
            onClick={handleLogout}
            className="p-1 hover:bg-muted rounded"
            data-testid="button-logout"
          >
            <i className="fas fa-sign-out-alt text-muted-foreground"></i>
          </button>
        </div>
      </div>
    </aside>
  );
}
