import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import api from "@/api/client";
import { type Role } from "@/api/client";

export type AuthDepartement = {
  id: number;
  nom: string;
  type: string;
};

export type AuthUser = {
  id: number;
  email: string;
  role: Role;
  communauteZone?: string | null;
  parentUserId?: number | null;
  fidele?: { id: number; nomPrenoms: string; codeMembre: string } | null;
  departementsResponsable?: AuthDepartement[];
};

type AuthState = {
  user: AuthUser | null;
  token: string | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<AuthUser>;
  logout: () => void;
  refreshMe: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

type LoginResponse = {
  token: string;
  user: {
    id: number;
    email: string;
    role: Role;
    communauteZone?: string | null;
    parentUserId?: number | null;
  };
};

type MeResponse = {
  id: number;
  email: string;
  role: Role;
  isActive: boolean;
  communauteZone?: string | null;
  parentUserId?: number | null;
  fidele?: { id: number; nomPrenoms: string; codeMembre: string } | null;
  departementsResponsable?: AuthDepartement[];
};

function mapMe(data: MeResponse): AuthUser {
  return {
    id: data.id,
    email: data.email,
    role: data.role,
    communauteZone: data.communauteZone ?? null,
    parentUserId: data.parentUserId ?? null,
    fidele: data.fidele ?? null,
    departementsResponsable: data.departementsResponsable ?? [],
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [token, setToken] = useState<string | null>(() =>
    typeof window !== "undefined" ? localStorage.getItem("token") : null
  );
  const [loading, setLoading] = useState(true);

  const refreshMe = useCallback(async () => {
    try {
      const { data } = await api.get<MeResponse>("/auth/me");
      if (!data.isActive) {
        localStorage.removeItem("token");
        setUser(null);
        setToken(null);
        return;
      }
      setUser(mapMe(data));
      setToken(localStorage.getItem("token"));
    } catch {
      localStorage.removeItem("token");
      setUser(null);
      setToken(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refreshMe();
  }, [refreshMe]);

  const login = useCallback(async (email: string, password: string) => {
    const { data } = await api.post<LoginResponse>("/auth/login", {
      email,
      password,
    });
    localStorage.setItem("token", data.token);
    setToken(data.token);
    const { data: me } = await api.get<MeResponse>("/auth/me");
    const u = mapMe(me);
    setUser(u);
    return u;
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem("token");
    setToken(null);
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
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
