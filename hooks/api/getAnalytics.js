import { API_BASE_URL } from "@/lib/config";
import axios from "axios";



// Get comprehensive stats by userId
 const getUserStats = async (userId) => {
  try {
    
    const response = await axios.get(
      `${API_BASE_URL}/api/auth/get-dashboard-analytics/${userId}`,
      {
        headers: {
          "Content-Type": "application/json",
        }
      }
    );

    return response.data;
  } catch (error) {
    console.error("Error fetching stats:", error);
    throw error;
  }
};

export default getUserStats;