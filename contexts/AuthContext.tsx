"use client";

import type React from "react";
import { createContext, useContext, useState, useEffect, useCallback } from "react";
import type { AuthConfig } from "@/lib/types";
import { apiFetch, setAuthToken } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

export interface AppUser {
  id: string;
  firstName?: string;
  lastName?: string;
  email: string;
  phone?: string;
  avatar?: string;
}

interface AuthContextType {
  isAuthenticated: boolean;
  user: AppUser | null;
  authConfig: AuthConfig | null;
  isLoading: boolean;
  login: (config: AuthConfig) => Promise<void>;
  setSession: (user: AppUser, token?: string) => void;
  logout: () => Promise<void>;
  updateConfig: (config: Partial<AuthConfig>) => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider = ({ children }: { children: React.ReactNode }) => {
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [user, setUser] = useState<AppUser | null>(null);
  const [authConfig, setAuthConfig] = useState<AuthConfig | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const { toast } = useToast();

  // Verify session with backend rather than trusting client storage alone
  useEffect(() => {
    let active = true;
    const savedAuth = localStorage.getItem("whatsapp_auth");
    if (savedAuth) {
      try {
        const parsedAuth = JSON.parse(savedAuth) as AuthConfig;
        setAuthConfig(parsedAuth);
        if (parsedAuth.accessToken) setAuthToken(parsedAuth.accessToken);
      } catch {
        localStorage.removeItem("whatsapp_auth");
      }
    }

    const savedToken = localStorage.getItem("token");
    if (savedToken) {
      setAuthToken(savedToken);
    }

    const verifySession = async () => {
      try {
        const oidcRes = await fetch("/api/oidc/session", {
          credentials: "include",
          cache: "no-store",
        });
        if (oidcRes.ok) {
          const oidcData = (await oidcRes.json()) as {
            authenticated?: boolean;
            user?: AppUser;
          };
          if (active && oidcData?.authenticated && oidcData.user) {
            setUser(oidcData.user);
            setIsAuthenticated(true);
            localStorage.setItem("user", JSON.stringify(oidcData.user));
            return;
          }
        }

        // Fall back to legacy email/password/Google session when a token or user hint exists
        if (savedToken || localStorage.getItem("user")) {
          const res = await apiFetch<{ user: AppUser }>("/api/auth/me");
          if (active && res?.user) {
            setUser(res.user);
            setIsAuthenticated(true);
            localStorage.setItem("user", JSON.stringify(res.user));
            return;
          }
        }

        if (active) {
          setUser(null);
          setIsAuthenticated(false);
        }
      } catch {
        if (active) {
          setUser(null);
          setIsAuthenticated(false);
          localStorage.removeItem("user");
          localStorage.removeItem("token");
          setAuthToken("");
        }
      } finally {
        if (active) setIsLoading(false);
      }
    };

    void verifySession();

    return () => {
      active = false;
    };
  }, []);

  const setSession = useCallback((nextUser: AppUser, token?: string) => {
    localStorage.setItem("user", JSON.stringify(nextUser));
    if (token) {
      localStorage.setItem("token", token);
      setAuthToken(token);
    }
    setUser(nextUser);
    setIsAuthenticated(true);
  }, []);

  const login = async (config: AuthConfig) => {
    try {
      setIsLoading(true);
      setAuthToken(config.accessToken);
      localStorage.setItem("whatsapp_auth", JSON.stringify(config));
      setAuthConfig(config);
      setIsAuthenticated(true);

      toast({
        title: "Authentication successful",
        description: "You are now connected to the WhatsApp Cloud API.",
      });
    } catch (error) {
      console.error("Login error:", error);
      toast({
        title: "Authentication failed",
        description: "Please check your credentials and try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const logout = useCallback(async () => {
    let oidcLogoutUrl: string | null = null;
    try {
      const [oidcRes] = await Promise.allSettled([
        fetch("/api/oidc/logout", { method: "POST", credentials: "include" }),
        apiFetch("/api/auth/logout", { method: "POST" }),
      ]);
      if (oidcRes.status === "fulfilled" && oidcRes.value.ok) {
        const data = (await oidcRes.value.json()) as { logoutUrl?: string | null };
        if (data?.logoutUrl) oidcLogoutUrl = data.logoutUrl;
      }
    } catch {
      // Proceed with local cleanup even if network call fails
    } finally {
      localStorage.removeItem("whatsapp_auth");
      localStorage.removeItem("user");
      localStorage.removeItem("token");
      setAuthToken("");
      setAuthConfig(null);
      setUser(null);
      setIsAuthenticated(false);

      toast({
        title: "Logged out",
        description: "You have been signed out safely.",
      });

      if (oidcLogoutUrl && typeof window !== "undefined") {
        window.location.assign(oidcLogoutUrl);
      }
    }
  }, [toast]);

  const updateConfig = (config: Partial<AuthConfig>) => {
    if (!authConfig) return;
    const updatedConfig = { ...authConfig, ...config };
    localStorage.setItem("whatsapp_auth", JSON.stringify(updatedConfig));
    setAuthConfig(updatedConfig);
    if (config.accessToken) {
      setAuthToken(config.accessToken);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        isAuthenticated,
        user,
        authConfig,
        isLoading,
        login,
        setSession,
        logout,
        updateConfig,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
};
