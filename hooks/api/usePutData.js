import { useMutation, useQueryClient } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";

const updateContactFn = async ({ id, updatedData }) => {
  return apiFetch(`/api/auth/updateContact/${id}`, {
    method: "PUT",
    body: JSON.stringify(updatedData),
  });
};

const useUpdateContact = () => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: updateContactFn,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["contacts"] });
    },
  });
};

export default useUpdateContact;
