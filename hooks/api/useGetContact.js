import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";

const useGetContacts = (url) => {
  const isValidUrl =
    Boolean(url) && !String(url).includes("/null") && !String(url).includes("/undefined");

  const { data, isLoading, isError, error, refetch } = useQuery({
    queryKey: ["contacts", url],
    queryFn: () => apiFetch(url),
    enabled: isValidUrl,
    staleTime: 60 * 1000,
  });

  return {
    data,
    loading: isLoading,
    error: isError ? error.message : null,
    refetch,
  };
};

export default useGetContacts;
