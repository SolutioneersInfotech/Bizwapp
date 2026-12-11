import { API_BASE_URL } from "@/lib/config";
import axios from "axios";



// Get 5 latest messages by userId
export const getLatestMessages = async (userId) => {
  try {    
    const response = await axios.get(
      `${API_BASE_URL}/api/auth/recent-conversations/${userId}`,
      {
        headers: {
          "Content-Type": "application/json",
        }
      }
    );

    return response.data;
  } catch (error) {
    console.error("Error fetching latest messages:", error);
    throw error;
  }
};

export default getLatestMessages;