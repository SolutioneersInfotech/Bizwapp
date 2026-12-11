"use client";

import type React from "react";
import { createContext, useContext, useState, useEffect, useCallback } from "react";
import type { Template } from "@/lib/types";
import { useAuth } from "./AuthContext";
import { apiFetch } from "@/lib/api";
import { useToast } from "@/hooks/use-toast";

interface TemplateContextType {
  templates: Template[];
  fetchTemplates: () => Promise<void>;
  createTemplate: (template: Omit<Template, "id">) => Promise<void>;
  updateTemplate: (id: string, template: Partial<Template>) => Promise<void>;
  deleteTemplate: (id: string) => Promise<void>;
  isLoading: boolean;
}

const TemplateContext = createContext<TemplateContextType | undefined>(undefined);

export const TemplateProvider = ({ children }: { children: React.ReactNode }) => {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const { isAuthenticated } = useAuth();
  const { toast } = useToast();

  useEffect(() => {
    const savedTemplates = localStorage.getItem("whatsapp_templates");
    if (savedTemplates) {
      try {
        setTemplates(JSON.parse(savedTemplates));
      } catch {
        localStorage.removeItem("whatsapp_templates");
      }
    }
  }, []);

  useEffect(() => {
    if (templates.length > 0) {
      localStorage.setItem("whatsapp_templates", JSON.stringify(templates));
    }
  }, [templates]);

  const fetchTemplates = useCallback(async () => {
    if (!isAuthenticated) return;

    setIsLoading(true);
    try {
      const data = await apiFetch<{ data?: any[] }>("/api/auth/getAllTemplates");
      if (Array.isArray(data?.data)) {
        const mapped: Template[] = data.data.map((t: any) => ({
          id: t.id || t.name,
          name: t.name,
          category: t.category || "MARKETING",
          message:
            t.components?.find((c: any) => c.type === "BODY")?.text || "",
          status: t.status || "Pending",
          updated: new Date().toISOString(),
          usageCount: 0,
          language: t.language || "en_US",
          components: t.components || [],
        }));
        setTemplates(mapped);
      }
    } catch (error) {
      console.error("Error fetching templates:", error);
    } finally {
      setIsLoading(false);
    }
  }, [isAuthenticated]);

  const createTemplate = async (template: Omit<Template, "id">) => {
    setIsLoading(true);
    try {
      const newTemplate: Template = {
        ...template,
        id: `template_${Date.now()}`,
        updated: new Date().toISOString(),
        usageCount: 0,
      };
      setTemplates((prev) => [...prev, newTemplate]);
    } catch (error) {
      console.error("Error creating template:", error);
      toast({
        title: "Failed to create template",
        description: "There was an error creating your template. Please try again.",
        variant: "destructive",
      });
    } finally {
      setIsLoading(false);
    }
  };

  const updateTemplate = async (id: string, template: Partial<Template>) => {
    setIsLoading(true);
    try {
      setTemplates((prev) =>
        prev.map((t) =>
          t.id === id ? { ...t, ...template, updated: new Date().toISOString() } : t
        )
      );
      toast({
        title: "Template updated",
        description: "Your template has been updated successfully.",
      });
    } catch (error) {
      console.error("Error updating template:", error);
    } finally {
      setIsLoading(false);
    }
  };

  const deleteTemplate = async (id: string) => {
    setIsLoading(true);
    try {
      setTemplates((prev) => prev.filter((t) => t.id !== id));
      toast({
        title: "Template deleted",
        description: "Your template has been deleted successfully.",
      });
    } catch (error) {
      console.error("Error deleting template:", error);
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <TemplateContext.Provider
      value={{
        templates,
        fetchTemplates,
        createTemplate,
        updateTemplate,
        deleteTemplate,
        isLoading,
      }}
    >
      {children}
    </TemplateContext.Provider>
  );
};

export const useTemplates = () => {
  const context = useContext(TemplateContext);
  if (context === undefined) {
    throw new Error("useTemplates must be used within a TemplateProvider");
  }
  return context;
};
