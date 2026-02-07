import { createContext, useContext, useState, useEffect, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { User } from "@shared/schema";
import type { User as AuthUser } from "@shared/models/auth";

interface AuthContextType {
  user: User | null;
  authUser: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (user: User) => void;
  logout: () => void;
  updateUser: (updates: Partial<User>) => void;
  refreshUser: () => Promise<void>;
  refreshAuthUser: () => Promise<void>;
  switchRole: (role: string) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

async function fetchAuthUser(): Promise<AuthUser | null> {
  const response = await fetch("/api/auth/user", {
    credentials: "include",
  });

  if (response.status === 401) {
    return null;
  }

  if (!response.ok) {
    throw new Error(`${response.status}: ${response.statusText}`);
  }

  return response.json();
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [isLoadingUser, setIsLoadingUser] = useState(false);

  const { data: authUser, isLoading: isLoadingAuth } = useQuery<AuthUser | null>({
    queryKey: ["/api/auth/user"],
    queryFn: fetchAuthUser,
    retry: false,
    staleTime: 1000 * 30, // 30 seconds - refresh more frequently
  });

  const isAuthenticated = !!authUser;

  const fetchUserProfile = async () => {
    if (!authUser) {
      setUser(null);
      return;
    }
    
    setIsLoadingUser(true);
    try {
      const response = await fetch(`/api/users/${authUser.id}`);
      if (response.ok) {
        const userData = await response.json();
        setUser(userData);
      } else {
        const displayName = authUser.firstName && authUser.lastName 
          ? `${authUser.firstName} ${authUser.lastName}` 
          : authUser.email?.split("@")[0] || "User";
        // Determine rank and level based on owner level
        const isOwner = authUser.ownerLevel && authUser.ownerLevel > 0;
        const ownerRank = authUser.ownerLevel === 2 ? "Owner" : authUser.ownerLevel === 1 ? "Owner" : "Entry";
        const ownerLevel = authUser.ownerLevel || 1;
        
        setUser({
          id: authUser.id,
          username: authUser.email?.split("@")[0] || "user",
          password: "",
          email: authUser.email || "",
          displayName,
          bio: null,
          avatar: authUser.profileImageUrl || null,
          role: authUser.ownerLevel === 2 ? "owner" : authUser.ownerLevel === 1 ? "owner" : "employee",
          teamId: null,
          departmentId: null,
          currentRank: ownerRank,
          currentLevel: ownerLevel,
          currentPoints: 0,
          totalXpLifetime: 0,
          lifetimePoints: 0,
          titleLabel: isOwner ? `Owner Level ${authUser.ownerLevel}` : null,
          careerPathId: null,
          createdAt: new Date(),
          status: "active",
          suspendedAt: null,
          suspendedBy: null,
          ptoDaysTotal: 21,
          ptoDaysUsed: 0,
          employmentStartDate: new Date(),
          workStatus: "home",
        });
      }
    } catch {
      setUser(null);
    } finally {
      setIsLoadingUser(false);
    }
  };

  useEffect(() => {
    if (isAuthenticated) {
      fetchUserProfile();
    } else {
      setUser(null);
    }
  }, [isAuthenticated, authUser?.id]);

  const login = (userData: User) => {
    setUser(userData);
  };

  const logout = () => {
    queryClient.setQueryData(["/api/auth/user"], null);
    window.location.href = "/api/logout";
  };

  const updateUser = (updates: Partial<User>) => {
    if (user) {
      setUser({ ...user, ...updates });
    }
  };

  const refreshUser = async () => {
    if (isAuthenticated) {
      await fetchUserProfile();
    }
  };

  const refreshAuthUser = async () => {
    // Fetch fresh data and update cache directly to ensure immediate state update
    const freshData = await fetchAuthUser();
    queryClient.setQueryData(["/api/auth/user"], freshData);
  };

  const switchRole = async (role: string) => {
    try {
      const response = await fetch("/api/users/switch-role", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ role }),
      });
      if (response.ok) {
        const userData = await response.json();
        setUser(userData);
      }
    } catch (error) {
      console.error("Failed to switch role:", error);
    }
  };

  const isLoading = isLoadingAuth || isLoadingUser;

  return (
    <AuthContext.Provider value={{ 
      user, 
      authUser: authUser ?? null,
      isLoading, 
      isAuthenticated,
      login, 
      logout,
      updateUser,
      refreshUser,
      refreshAuthUser,
      switchRole
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
