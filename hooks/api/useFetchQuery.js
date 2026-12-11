import { useQuery } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";

export function useFetchQuery(key, url, options = {}) {
  const isValidUrl =
    Boolean(url) && !String(url).includes("/null") && !String(url).includes("/undefined");

  return useQuery({
    queryKey: [key, url],
    queryFn: () => apiFetch(url),
    enabled: isValidUrl,
    staleTime: 5 * 60 * 1000,
    ...options,
  });
}

export default useFetchQuery;
