"use client";

import type React from "react";
import { createContext, useContext, useState, useCallback } from "react";
import type { Template } from "@/lib/types";
import { useAuth } from "./AuthContext";
import {
  createWorkspaceTemplate,
  deleteWorkspaceTemplate,
  fetchWorkspaceTemplates,
  updateWorkspaceTemplate,
} from "@/lib/whatsapp-accounts";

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

  const fetchTemplates = useCallback(async () => {
    if (!isAuthenticated) return;
    setIsLoading(true);
    try {
      const res = await fetchWorkspaceTemplates();
      if (Array.isArray(res?.data)) {
        const mapped: Template[] = res.data.map((t) => ({
          id: t._id || t.name,
          name: t.name,
          category: t.category || "MARKETING",
          message:
            t.components?.find((c) => c.type?.toUpperCase() === "BODY")?.text || "",
          status:
            t.status?.toUpperCase() === "APPROVED"
              ? "Approved"
              : t.status?.toUpperCase() === "REJECTED"
                ? "Rejected"
                : "Pending",
          updated: t.updatedAt || t.lastSyncedAt || new Date().toISOString(),
          usageCount: 0,
          language: t.language || "en_US",
          components: (t.components || []).map((c) => {
            const lower = (c.type || "body").toLowerCase();
            const mappedType: "header" | "body" | "footer" | "button" =
              lower === "header" || lower === "footer"
                ? lower
                : lower === "buttons" || lower === "button"
                  ? "button"
                  : "body";
            return {
              type: mappedType,
              text: c.text,
            };
          }),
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
      await createWorkspaceTemplate({
        name: template.name,
        category: template.category || "UTILITY",
        language: template.language || "en_US",
        components:
          template.components && template.components.length > 0
            ? template.components
            : [{ type: "BODY", text: template.message }],
      });
      await fetchTemplates();
    } finally {
      setIsLoading(false);
    }
  };

  const updateTemplate = async (id: string, template: Partial<Template>) => {
    setIsLoading(true);
    try {
      await updateWorkspaceTemplate(id, {
        category: template.category,
        components:
          template.components && template.components.length > 0
            ? template.components
            : [{ type: "BODY", text: template.message || "" }],
      });
      await fetchTemplates();
    } finally {
      setIsLoading(false);
    }
  };

  const deleteTemplate = async (id: string) => {
    setIsLoading(true);
    try {
      await deleteWorkspaceTemplate(id);
      await fetchTemplates();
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
