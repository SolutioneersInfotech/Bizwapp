import { backendApi } from "@/lib/api";

// Get 5 latest workspace-scoped messages for userId
export const getLatestMessages = async (userId) => {
  try {
    const response = await backendApi.get(
      `/api/auth/recent-conversations/${userId}`
    );
    return response.data;
  } catch (error) {
    console.error("Error fetching latest messages:", error);
    throw error;
  }
};

export default getLatestMessages;
