import { apiRequest } from "@/lib/api";
import { deleteToken, getToken, saveToken } from "@/lib/auth-storage";
import React, {
    createContext,
    useCallback,
    useEffect,
    useMemo,
    useState,
} from "react";

type User = {
  id: string;
  email: string;
  profileCompleted?: boolean;
  username?: string;
  displayName?: string;
  profilePicture?: string | null;
  bio?: string | null;
  interests?: string[];
  locationEnabled?: boolean;
  isPrivate?: boolean;
} | null;

type AuthContextValue = {
  user: User;
  token: string | null;
  loading: boolean;
  signIn: (email: string, password: string) => Promise<void>;
  signUp: (email: string, password: string) => Promise<void>;
  signOut: () => Promise<void>;
  updateUser: (userData: Partial<User>) => void;
};

export const AuthContext = createContext<AuthContextValue | undefined>(
  undefined,
);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User>(null);
  const [token, setToken] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const storedToken = await getToken();
        if (!storedToken) return;
        setToken(storedToken);
        const me = await apiRequest("/auth/me", {
          headers: { Authorization: `Bearer ${storedToken}` },
        });
        setUser(me.user);
      } catch {
        // ignore
      } finally {
        setLoading(false);
      }
    })();
  }, []);

  const signIn = useCallback(async (email: string, password: string) => {
    const data = await apiRequest("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    await saveToken(data.token);
    setToken(data.token);
    setUser(data.user);
  }, []);

  const signUp = useCallback(async (email: string, password: string) => {
    const data = await apiRequest("/auth/register", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    await saveToken(data.token);
    setToken(data.token);
    setUser(data.user);
  }, []);

  const signOut = useCallback(async () => {
    await deleteToken();
    setToken(null);
    setUser(null);
  }, []);

  const updateUser = useCallback((userData: Partial<User>) => {
    setUser((prev) => (prev ? { ...prev, ...userData } : null));
  }, []);

  const value = useMemo(
    () => ({ user, token, loading, signIn, signUp, signOut, updateUser }),
    [user, token, loading, signIn, signUp, signOut, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = React.useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
