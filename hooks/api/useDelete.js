import { useState } from "react";
import { apiFetch } from "@/lib/api";

const useDelete = (baseUrl) => {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(false);

  const deleteItem = async (id) => {
    setLoading(true);
    setError(null);
    setSuccess(false);

    try {
      const targetUrl = id && !String(baseUrl).endsWith(`/${id}`)
        ? `${baseUrl}/${id}`
        : baseUrl;

      const data = await apiFetch(targetUrl, { method: "DELETE" });
      setSuccess(true);
      return data;
    } catch (err) {
      setError(err.message || "Unknown error");
      throw err;
    } finally {
      setLoading(false);
    }
  };

  return { deleteItem, loading, error, success };
};

export default useDelete;
