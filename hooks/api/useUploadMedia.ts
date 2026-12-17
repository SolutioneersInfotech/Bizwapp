import { useState } from 'react';
import { backendApi } from '@/lib/api';

const useFacebookUpload = () => {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [responseData, setResponseData] = useState<unknown>(null);

  const uploadToFacebook = async (file: File | Blob, uploadUrl: string) => {

    console.log("uploadToFacebookuploadToFacebook");
    setUploading(true); 
    setError(null);
    setResponseData(null);

    console.log("file" , file)
    
    console.log("uploadUrl" , uploadUrl)

    const formData = new FormData(); 
    formData.append('file', file);
    formData.append('uploadUrl', uploadUrl); // This should be like: page-id/photos?access_token=PAGE_ACCESS_TOKEN

    try {
      const res = await backendApi.post('/api/auth/upload-to-fb', formData, {
        headers: {
          'Content-Type': 'multipart/form-data',
        },
      });
      setResponseData(res.data);
      return res.data;
    } catch (err: unknown) {
      const message =
        typeof err === 'object' &&
        err !== null &&
        'response' in err &&
        typeof (err as { response?: { data?: { error?: string } } }).response?.data?.error === 'string'
          ? (err as { response: { data: { error: string } } }).response.data.error
          : 'Upload failed';
      setError(message);
      return null;
    } finally {
      setUploading(false);
    }
  };

  return {
    uploadToFacebook,
    uploading,
    error,
    responseData,
  };
};

export default useFacebookUpload;
