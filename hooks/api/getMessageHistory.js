import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";

const fetchMessageHistory = async ({ queryKey }) => {
  const [, _userId, phoneNumber] = queryKey;
  return apiFetch(`/api/auth/gettingConversations/${encodeURIComponent(phoneNumber)}`);
};

const useMessageHistory = (userId, phoneNumber) => {
  return useQuery({
    queryKey: ["messageHistory", userId, phoneNumber],
    queryFn: fetchMessageHistory,
    enabled: Boolean(userId && phoneNumber),
    staleTime: 0,
  });
};

export default useMessageHistory;
