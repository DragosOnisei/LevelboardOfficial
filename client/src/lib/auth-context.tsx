import { createContext, useContext, useState, useEffect, type ReactNode } from "react";
import type { User, UserRole } from "@shared/schema";

interface AuthContextType {
  user: User;
  isLoading: boolean;
  login: (user: User) => void;
  logout: () => void;
  switchRole: (role: UserRole) => void;
  updateUser: (updates: Partial<User>) => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

// Demo users for each role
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
    currentXp: 1850,
    totalXpLifetime: 4350,
    skillPoints: 12,
    titleLabel: "Video Editor",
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
    currentXp: 14500,
    totalXpLifetime: 45000,
    skillPoints: 85,
    titleLabel: "Team Lead",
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
    currentRank: "Supervisor",
    currentLevel: 5,
    currentXp: 95000,
    totalXpLifetime: 250000,
    skillPoints: 250,
    titleLabel: "CEO",
    createdAt: new Date(),
  },
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User>(demoUsers.employee);
  const [currentRole, setCurrentRole] = useState<UserRole>("employee");
  const [isLoading, setIsLoading] = useState(true);

  const fetchUser = async (role: UserRole) => {
    setIsLoading(true);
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
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchUser(currentRole);
  }, [currentRole]);

  const login = (userData: User) => {
    setUser(userData);
  };

  const logout = () => {
    setUser(demoUsers.employee);
    setCurrentRole("employee");
  };

  const switchRole = (role: UserRole) => {
    setCurrentRole(role);
  };

  const updateUser = (updates: Partial<User>) => {
    setUser({ ...user, ...updates });
  };

  const refreshUser = async () => {
    await fetchUser(currentRole);
  };

  return (
    <AuthContext.Provider value={{ 
      user, 
      isLoading, 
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
