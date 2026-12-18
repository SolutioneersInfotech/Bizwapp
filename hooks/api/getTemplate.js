import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";
import { useWorkspace } from "@/contexts/WorkspaceContext";

const fetchTemplates = async () => {
  return apiFetch("/api/auth/getAllTemplates");
};

export const useWhatsAppTemplates = () => {
  const { activeWorkspaceId } = useWorkspace();
  return useQuery({
    queryKey: ["whatsappTemplates", activeWorkspaceId],
    queryFn: fetchTemplates,
    enabled: Boolean(activeWorkspaceId),
    retry: false,
    staleTime: 2 * 60 * 1000,
  });
};
