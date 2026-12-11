import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";

const fetchTemplates = async () => {
  return apiFetch("/api/auth/getAllTemplates");
};

export const useWhatsAppTemplates = () => {
  return useQuery({
    queryKey: ["whatsappTemplates"],
    queryFn: fetchTemplates,
    staleTime: 2 * 60 * 1000,
  });
};
