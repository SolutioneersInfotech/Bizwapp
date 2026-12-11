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

  useEffect(() => {
    const savedAuth = localStorage.getItem("whatsapp_auth");
    if (savedAuth) {
      try {
        const parsedAuth = JSON.parse(savedAuth) as AuthConfig;
        setAuthConfig(parsedAuth);
        if (parsedAuth.accessToken) {
          setAuthToken(parsedAuth.accessToken);
        }
        setIsAuthenticated(true);
      } catch {
        localStorage.removeItem("whatsapp_auth");
      }
    }

    const savedUser = localStorage.getItem("user");
    const savedToken = localStorage.getItem("token");
    if (savedToken) {
      setAuthToken(savedToken);
    }
    if (savedUser) {
      try {
        const parsedUser = JSON.parse(savedUser) as AppUser;
        setUser(parsedUser);
        setIsAuthenticated(true);
      } catch {
        localStorage.removeItem("user");
      }
    }

    setIsLoading(false);
  }, []);

  const setSession = useCallback((nextUser: AppUser, token?: string) => {
    localStorage.setItem("user", JSON.stringify(nextUser));
    if (token) {
      localStorage.setItem("token", token);
      setAuthToken(token);
    }
    document.cookie = "bizwapp_session=1; path=/; max-age=604800; SameSite=Lax";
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
    try {
      await apiFetch("/api/auth/logout", { method: "POST" });
    } catch {
      // Proceed with local cleanup even if network call fails
    } finally {
      localStorage.removeItem("whatsapp_auth");
      localStorage.removeItem("user");
      localStorage.removeItem("token");
      document.cookie = "bizwapp_session=; path=/; max-age=0; SameSite=Lax";
      setAuthToken("");
      setAuthConfig(null);
      setUser(null);
      setIsAuthenticated(false);

      toast({
        title: "Logged out",
        description: "You have been signed out safely.",
      });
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
