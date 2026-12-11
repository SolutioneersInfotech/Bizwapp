import { API_BASE_URL } from "@/lib/config";
import axios from "axios";



// delete by userId
 const clearNotification = async (userId) => {
  try {
    const res = await axios.delete(`${API_BASE_URL}/api/auth/clearNotification/${userId}`);
    return res.data;
  } catch (err) {
    throw err.response ? err.response.data : { message: err.message };
  }
};

export default clearNotification;