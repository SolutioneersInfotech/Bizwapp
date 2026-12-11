import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";

const fetchUser = async () => {
  return apiFetch("/api/auth/me");
};

const useUser = () => {
  return useQuery({
    queryKey: ["user"],
    queryFn: fetchUser,
    retry: false,
    staleTime: 5 * 60 * 1000,
  });
};

export default useUser;
