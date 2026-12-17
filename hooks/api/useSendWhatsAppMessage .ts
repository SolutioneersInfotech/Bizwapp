import { useMutation } from "@tanstack/react-query";
import { apiFetch } from "@/lib/api";

type SendMessageParams = {
  userId: string;
  contacts: {
    phoneNumber: string;
    name: string;
  }[];
  message: string;
  phoneNumberId?: string;
};

const useSendWhatsAppMessage = () => {
  return useMutation<any, Error, SendMessageParams>({
    mutationFn: async ({ contacts, message, userId, phoneNumberId }: SendMessageParams) => {
      return apiFetch("/api/auth/SendingBulkContacts", {
        method: "POST",
        body: JSON.stringify({
          contacts,
          message,
          userId,
          ...(phoneNumberId ? { phoneNumberId } : {}),
        }),
      });
    },
  });
};

export default useSendWhatsAppMessage;
