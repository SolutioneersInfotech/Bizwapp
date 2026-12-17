import { backendApi } from "@/lib/api";

const deleteMultipleContacts = async (contactIds) => {
  try {
    const response = await backendApi.delete(
      "/api/auth/delete-multiple-contacts",
      {
        data: { contactIds },
      }
    );
    return response.data;
  } catch (error) {
    console.error("Error deleting contacts:", error);
    throw error;
  }
};

export default deleteMultipleContacts;
