import { useMutation, useQueryClient } from "@tanstack/react-query";
import { backendApi } from "@/lib/api";

const usePutData = (url: string, invalidateKey?: string[]) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (data: any) => {
      const response = await backendApi.put(url, data);
      return response.data;
    },
    onSuccess: () => {
      if (invalidateKey) {
        queryClient.invalidateQueries({ queryKey: invalidateKey });
      }
    },
    onError: (error) => {
      console.error("PUT request failed:", error);
    },
  });
};

export default usePutData;
