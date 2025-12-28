import { createContext, useContext, useState, useEffect, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { User, UserRole } from "@shared/schema";
import type { User as AuthUser } from "@shared/models/auth";

interface AuthContextType {
  user: User | null;
  authUser: AuthUser | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (user: User) => void;
  logout: () => void;
  switchRole: (role: UserRole) => void;
  updateUser: (updates: Partial<User>) => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Fetch the authenticated user from the auth system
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

// Demo users for each role (used for role switching demo)
const demoUsers: Record<UserRole, User> = {
  employee: {
    id: "emp-1",
    username: "alex.chen",
    password: "",
    email: "alex@company.com",
    displayName: "Alex Chen",
    bio: "Video editor passionate about storytelling through visuals.",
    avatar: null,
    role: "employee",
    teamId: "team-1",
    departmentId: "dept-1",
    currentRank: "Junior",
    currentLevel: 3,
    currentPoints: 1850,
    totalXpLifetime: 4350,
    lifetimePoints: 4350,
    titleLabel: "Video Editor",
    careerPathId: null,
    createdAt: new Date(),
  },
  manager: {
    id: "mgr-1",
    username: "sarah.wilson",
    password: "",
    email: "sarah@company.com",
    displayName: "Sarah Wilson",
    bio: "Experienced team lead focused on developing talent and driving results.",
    avatar: null,
    role: "manager",
    teamId: "team-1",
    departmentId: "dept-1",
    currentRank: "Senior",
    currentLevel: 4,
    currentPoints: 14500,
    totalXpLifetime: 45000,
    lifetimePoints: 45000,
    titleLabel: "Team Lead",
    careerPathId: null,
    createdAt: new Date(),
  },
  owner: {
    id: "own-1",
    username: "james.founder",
    password: "",
    email: "james@company.com",
    displayName: "James Founder",
    bio: "Founder and CEO with a vision for gamified employee development.",
    avatar: null,
    role: "owner",
    teamId: null,
    departmentId: null,
    currentRank: "Owner",
    currentLevel: 2,
    currentPoints: 95000,
    totalXpLifetime: 250000,
    lifetimePoints: 250000,
    titleLabel: "CEO",
    careerPathId: null,
    createdAt: new Date(),
  },
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const queryClient = useQueryClient();
  const [user, setUser] = useState<User | null>(null);
  const [currentRole, setCurrentRole] = useState<UserRole>("employee");
  const [isLoadingDemoUser, setIsLoadingDemoUser] = useState(false);

  // Query for the authenticated user
  const { data: authUser, isLoading: isLoadingAuth } = useQuery<AuthUser | null>({
    queryKey: ["/api/auth/user"],
    queryFn: fetchAuthUser,
    retry: false,
    staleTime: 1000 * 60 * 5, // 5 minutes
  });

  const isAuthenticated = !!authUser;

  // Fetch demo user based on role (only when authenticated)
  const fetchDemoUser = async (role: UserRole) => {
    setIsLoadingDemoUser(true);
    try {
      const response = await fetch(`/api/users/me?role=${role}`);
      if (response.ok) {
        const userData = await response.json();
        setUser(userData);
      } else {
        setUser(demoUsers[role]);
      }
    } catch {
      setUser(demoUsers[role]);
    } finally {
      setIsLoadingDemoUser(false);
    }
  };

  // Load demo user when authenticated and role changes
  useEffect(() => {
    if (isAuthenticated) {
      fetchDemoUser(currentRole);
    } else {
      setUser(null);
    }
  }, [isAuthenticated, currentRole]);

  const login = (userData: User) => {
    setUser(userData);
  };

  const logout = () => {
    queryClient.setQueryData(["/api/auth/user"], null);
    window.location.href = "/api/logout";
  };

  const switchRole = (role: UserRole) => {
    setCurrentRole(role);
  };

  const updateUser = (updates: Partial<User>) => {
    if (user) {
      setUser({ ...user, ...updates });
    }
  };

  const refreshUser = async () => {
    if (isAuthenticated) {
      await fetchDemoUser(currentRole);
    }
  };

  const isLoading = isLoadingAuth || isLoadingDemoUser;

  return (
    <AuthContext.Provider value={{ 
      user, 
      authUser: authUser ?? null,
      isLoading, 
      isAuthenticated,
      login, 
      logout,
      switchRole,
      updateUser,
      refreshUser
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
