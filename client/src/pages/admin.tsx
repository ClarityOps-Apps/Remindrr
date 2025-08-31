import { useState, useEffect } from "react";
import { useAuth } from "@/hooks/useAuth";
import { useToast } from "@/hooks/use-toast";
import { useQuery } from "@tanstack/react-query";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { isUnauthorizedError } from "@/lib/authUtils";
import { auth } from "@/lib/firebase";
import { Users, UserCheck, TrendingUp, Search } from "lucide-react";

async function getAuthHeaders(): Promise<HeadersInit> {
  const headers: HeadersInit = {};
  
  if (auth.currentUser) {
    try {
      const token = await auth.currentUser.getIdToken();
      headers.Authorization = `Bearer ${token}`;
    } catch (error) {
      console.error('Error getting Firebase token:', error);
    }
  }
  
  return headers;
}

interface User {
  id: string;
  email: string;
  firstName: string;
  lastName: string;
  phoneNumber?: string;
  smsConsentGiven: boolean;
  smsConsentDate?: Date;
  createdAt: Date;
  updatedAt: Date;
}

interface AdminStats {
  totalUsers: number;
  newUsersThisMonth: number;
  smsConsentRate: number;
}

interface UsersResponse {
  users: User[];
  pagination: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
}

export default function Admin() {
  const { isAuthenticated, isLoading, user } = useAuth();
  const { toast } = useToast();
  const [selectedUser, setSelectedUser] = useState<User | null>(null);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);

  // Redirect to home if not authenticated
  useEffect(() => {
    if (!isLoading && !isAuthenticated) {
      toast({
        title: "Unauthorized",
        description: "You are logged out. Logging in again...",
        variant: "destructive",
      });
      setTimeout(() => {
        window.location.href = "/api/login";
      }, 500);
      return;
    }
  }, [isAuthenticated, isLoading, toast]);

  const { data: stats, isLoading: statsLoading } = useQuery<AdminStats>({
    queryKey: ["/api/admin/stats"],
    retry: false,
  });

  const { data: usersData, isLoading: usersLoading, refetch: refetchUsers } = useQuery<UsersResponse>({
    queryKey: ["/api/admin/users", currentPage, searchTerm],
    queryFn: async () => {
      const params = new URLSearchParams({
        page: currentPage.toString(),
        limit: "50",
        ...(searchTerm && { search: searchTerm })
      });
      
      const authHeaders = await getAuthHeaders();
      const res = await fetch(`/api/admin/users?${params}`, {
        headers: authHeaders,
      });
      
      if (!res.ok) {
        const text = await res.text();
        throw new Error(`${res.status}: ${text}`);
      }
      
      return res.json();
    },
    retry: false,
  });

  const { data: userDetails } = useQuery({
    queryKey: ["/api/admin/users", selectedUser?.id],
    enabled: !!selectedUser,
    retry: false,
  });

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setCurrentPage(1);
    refetchUsers();
  };

  const getInitials = (firstName?: string, lastName?: string) => {
    if (!firstName && !lastName) return "U";
    return `${firstName?.[0] || ""}${lastName?.[0] || ""}`.toUpperCase();
  };

  const formatDate = (date: Date | string) => {
    return new Date(date).toLocaleDateString('en-US', {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit'
    });
  };

  if (isLoading || statsLoading || usersLoading) {
    return (
      <div className="space-y-6">
        <div>
          <div className="h-8 w-48 bg-muted animate-pulse rounded mb-2"></div>
          <div className="h-5 w-96 bg-muted animate-pulse rounded"></div>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {[...Array(3)].map((_, i) => (
            <Card key={i}>
              <CardHeader>
                <div className="h-6 w-24 bg-muted animate-pulse rounded"></div>
              </CardHeader>
              <CardContent>
                <div className="h-8 w-16 bg-muted animate-pulse rounded"></div>
              </CardContent>
            </Card>
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 fade-in">
      <div>
        <h2 className="text-2xl font-bold">Admin Dashboard</h2>
        <p className="text-muted-foreground">Manage users and view system analytics</p>
      </div>

      {/* Stats Overview */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Users</CardTitle>
            <Users className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="total-users">
              {stats?.totalUsers || 0}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">New This Month</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="new-users-month">
              {stats?.newUsersThisMonth || 0}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">SMS Consent Rate</CardTitle>
            <UserCheck className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold" data-testid="sms-consent-rate">
              {stats?.smsConsentRate || 0}%
            </div>
          </CardContent>
        </Card>
      </div>

      {/* User Management */}
      <Card>
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <CardTitle>User Management</CardTitle>
            <form onSubmit={handleSearch} className="flex gap-2">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <Input
                  placeholder="Search users..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="pl-10"
                  data-testid="search-users"
                />
              </div>
              <Button type="submit" variant="secondary" data-testid="search-button">
                Search
              </Button>
            </form>
          </div>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {usersData?.users.map((user) => (
              <div
                key={user.id}
                className="flex items-center justify-between p-4 border rounded-lg hover:bg-muted/50 transition-colors cursor-pointer"
                onClick={() => setSelectedUser(user)}
                data-testid={`user-item-${user.id}`}
              >
                <div className="flex items-center space-x-4">
                  <Avatar>
                    <AvatarFallback>{getInitials(user.firstName, user.lastName)}</AvatarFallback>
                  </Avatar>
                  <div>
                    <div className="font-medium">
                      {user.firstName && user.lastName
                        ? `${user.firstName} ${user.lastName}`
                        : user.email}
                    </div>
                    <div className="text-sm text-muted-foreground">{user.email}</div>
                    {user.phoneNumber && (
                      <div className="text-sm text-muted-foreground">{user.phoneNumber}</div>
                    )}
                  </div>
                </div>
                <div className="flex items-center space-x-2">
                  {user.smsConsentGiven ? (
                    <Badge variant="default" className="bg-green-100 text-green-800">
                      SMS Consent
                    </Badge>
                  ) : (
                    <Badge variant="secondary">No SMS</Badge>
                  )}
                  <div className="text-sm text-muted-foreground">
                    {formatDate(user.createdAt)}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          {usersData && usersData.pagination.totalPages > 1 && (
            <div className="flex justify-center items-center space-x-2 mt-6">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage(prev => Math.max(1, prev - 1))}
                disabled={currentPage === 1}
                data-testid="previous-page"
              >
                Previous
              </Button>
              <span className="text-sm text-muted-foreground">
                Page {currentPage} of {usersData.pagination.totalPages}
              </span>
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCurrentPage(prev => Math.min(usersData.pagination.totalPages, prev + 1))}
                disabled={currentPage === usersData.pagination.totalPages}
                data-testid="next-page"
              >
                Next
              </Button>
            </div>
          )}
        </CardContent>
      </Card>

      {/* User Details Modal/Side Panel */}
      {selectedUser && (
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>User Details</CardTitle>
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setSelectedUser(null)}
                data-testid="close-user-details"
              >
                ✕
              </Button>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="space-y-4">
                <h4 className="font-medium">Personal Information</h4>
                <div className="space-y-2">
                  <div>
                    <span className="text-sm font-medium">Name:</span>
                    <span className="ml-2">
                      {selectedUser.firstName && selectedUser.lastName
                        ? `${selectedUser.firstName} ${selectedUser.lastName}`
                        : "Not provided"}
                    </span>
                  </div>
                  <div>
                    <span className="text-sm font-medium">Email:</span>
                    <span className="ml-2">{selectedUser.email}</span>
                  </div>
                  <div>
                    <span className="text-sm font-medium">Phone:</span>
                    <span className="ml-2">{selectedUser.phoneNumber || "Not provided"}</span>
                  </div>
                  <div>
                    <span className="text-sm font-medium">SMS Consent:</span>
                    <span className="ml-2">
                      {selectedUser.smsConsentGiven ? "Yes" : "No"}
                      {selectedUser.smsConsentGiven && selectedUser.smsConsentDate && (
                        <span className="text-muted-foreground text-xs ml-1">
                          ({formatDate(selectedUser.smsConsentDate)})
                        </span>
                      )}
                    </span>
                  </div>
                </div>
              </div>
              <div className="space-y-4">
                <h4 className="font-medium">Account Information</h4>
                <div className="space-y-2">
                  <div>
                    <span className="text-sm font-medium">User ID:</span>
                    <span className="ml-2 font-mono text-xs">{selectedUser.id}</span>
                  </div>
                  <div>
                    <span className="text-sm font-medium">Created:</span>
                    <span className="ml-2">{formatDate(selectedUser.createdAt)}</span>
                  </div>
                  <div>
                    <span className="text-sm font-medium">Last Updated:</span>
                    <span className="ml-2">{formatDate(selectedUser.updatedAt)}</span>
                  </div>
                </div>
              </div>
            </div>

            {/* User Activity */}
            {userDetails && (
              <div className="mt-6">
                <h4 className="font-medium mb-4">Recent Activity</h4>
                <div className="space-y-2">
                  {userDetails.activity.length > 0 ? (
                    userDetails.activity.map((activity: any, index: number) => (
                      <div key={index} className="flex justify-between items-center p-2 bg-muted/30 rounded">
                        <span className="text-sm">{activity.details}</span>
                        <span className="text-xs text-muted-foreground">
                          {formatDate(activity.createdAt)}
                        </span>
                      </div>
                    ))
                  ) : (
                    <p className="text-sm text-muted-foreground">No recent activity</p>
                  )}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      )}
    </div>
  );
}