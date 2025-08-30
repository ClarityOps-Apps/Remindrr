import { useQuery } from "@tanstack/react-query";

export function useAuth() {
  const { data: user, isLoading } = useQuery({
    queryKey: ["/api/auth/user"],
    retry: false,
  });

  // Check if user has admin privileges
  const isAdmin = user && (
    import.meta.env.NODE_ENV === 'development' || 
    (user as any)?.id === '47071867'
  );

  return {
    user,
    isLoading,
    isAuthenticated: !!user,
    isAdmin,
  };
}
