import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";

const updateGoogleSheet = async ({ id, updateData }) => {
  return apiFetch(`/api/auth/update-google-sheet-config/${id}`, {
    method: "PUT",
    body: JSON.stringify(updateData),
  });
};

export const useUpdateGoogleSheet = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateGoogleSheet,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["googleSheets"] });
    },
    onError: (error) => {
      console.error("Error updating Google Sheet:", error);
    },
  });
};

export default useUpdateGoogleSheet;
