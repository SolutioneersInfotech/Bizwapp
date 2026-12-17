import { backendApi } from "@/lib/api";

// Get comprehensive workspace-scoped stats for userId
const getUserStats = async (userId) => {
  try {
    const response = await backendApi.get(
      `/api/auth/get-dashboard-analytics/${userId}`
    );
    return response.data;
  } catch (error) {
    console.error("Error fetching stats:", error);
    throw error;
  }
};

export default getUserStats;
