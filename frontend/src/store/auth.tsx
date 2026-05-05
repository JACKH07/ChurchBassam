import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  type ReactNode,
} from "react";
import { type Role } from "@/api/client";

type User = {
  id: number;
  email: string;
  role: Role;
};

/** Profil affiché dans l’interface (les API utilisent DISABLE_AUTH côté backend). */
const DEFAULT_USER: User = {
  id: 1,
  email: "admin@churchbassam.cma",
  role: "SUPER_ADMIN",
};

type AuthState = {
  user: User | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<User>;
  logout: () => void;
  refreshMe: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  useEffect(() => {
    localStorage.removeItem("token");
  }, []);

  const refreshMe = useCallback(async () => {}, []);

  const login = async (_email: string, _password: string) => DEFAULT_USER;

  const logout = () => {
    localStorage.removeItem("token");
  };

  return (
    <AuthContext.Provider
      value={{
        user: DEFAULT_USER,
        token: null,
        loading: false,
        login,
        logout,
        refreshMe,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth hors AuthProvider");
  return ctx;
}
