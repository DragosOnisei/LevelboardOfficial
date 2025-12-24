import { createContext, useContext, useState, type ReactNode } from "react";
import type { User, UserRole } from "@shared/schema";

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  login: (user: User) => void;
  logout: () => void;
  switchRole: (role: UserRole) => void;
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
  const [user, setUser] = useState<User | null>(demoUsers.employee);

  const login = (userData: User) => {
    setUser(userData);
  };

  const logout = () => {
    setUser(null);
  };

  const switchRole = (role: UserRole) => {
    setUser(demoUsers[role]);
  };

  return (
    <AuthContext.Provider value={{ 
      user, 
      isAuthenticated: !!user, 
      login, 
      logout,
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
