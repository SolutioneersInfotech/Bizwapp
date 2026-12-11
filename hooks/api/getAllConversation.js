import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";

const getAllConversation = async (userId) => {
  return apiFetch(`/api/auth/conversationHistory/${userId}`);
};

const useGetAllConversation = (userId, enabled = true) => {
  return useQuery({
    queryKey: ["conversation", userId],
    queryFn: () => getAllConversation(userId),
    enabled: Boolean(enabled && userId),
  });
};

export default useGetAllConversation;
