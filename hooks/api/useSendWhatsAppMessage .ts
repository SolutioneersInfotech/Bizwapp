import { useMutation } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";

type SendMessageParams = {
  userId: string;
  contacts: {
    phoneNumber: string;
    name: string;
  }[];
  message: string;
};

const useSendWhatsAppMessage = () => {
  return useMutation<any, Error, SendMessageParams>({
    mutationFn: async ({ contacts, message, userId }: SendMessageParams) => {
      return apiFetch("/api/auth/SendingBulkContacts", {
        method: "POST",
        body: JSON.stringify({ contacts, message, userId }),
      });
    },
  });
};

export default useSendWhatsAppMessage;
