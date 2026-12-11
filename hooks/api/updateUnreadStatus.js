import { useMutation } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";

const updateUnreadByPhoneNumber = async (phoneNumber) => {
  return apiFetch("/api/auth/changeUnreadStatus", {
    method: "PUT",
    body: JSON.stringify({ phoneNumber }),
  });
};

const useUpdateUnread = () => {
  return useMutation({
    mutationFn: updateUnreadByPhoneNumber,
  });
};

export default useUpdateUnread;
