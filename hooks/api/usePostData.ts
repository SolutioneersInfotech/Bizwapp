import { useMutation, UseMutationResult } from "@tanstack/react-query";
import { apiFetch, submitTrackedLegacyRequest } from "@/lib/api";

const usePostData = <TVariables = unknown, TResponse = any>(
  url: string,
  headers: Record<string, string> = { "Content-Type": "application/json" }
): UseMutationResult<TResponse, Error, TVariables> => {
  return useMutation<TResponse, Error, TVariables>({
    mutationFn: async (formData: TVariables): Promise<TResponse> => {
      return apiFetch<TResponse>(url, {
        method: "POST",
        headers,
        body: JSON.stringify(formData),
      });
    },
  });
};

export function useLegacyAuthPostData<TVariables = unknown, TResponse = any>(url: string) {
  return useMutation<TResponse, Error, { payload: TVariables; intent: string }>({
    mutationFn: ({payload,intent}) => submitTrackedLegacyRequest<TResponse>(url,intent,{method:"POST",body:JSON.stringify(payload)}),
  });
}

export default usePostData;
