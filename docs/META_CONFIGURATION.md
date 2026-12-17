# Meta WhatsApp Business Configuration Guide (B04-B)

## 1. Meta App Setup (Meta for Developers)
1. **Products**: Enable **WhatsApp** and **Facebook Login for Business** (Embedded Signup).
2. **Valid OAuth Redirect URIs**:
   - Production: `https://www.bizwapp.com/whatsapp/callback`
   - Local development: `http://localhost:3000/whatsapp/callback`
3. **Permissions**:
   - `whatsapp_business_management`
   - `whatsapp_business_messaging`
   - `business_management`
4. **Webhook**:
   - Callback URL: `https://api.bizwapp.com/api/auth/webhook`
   - Verify Token: matches `META_VERIFY_TOKEN` on `bizwapp-BackEnd`
   - Subscribed Fields: `messages`

## 2. Environment Variables
### Backend (`bizwapp-BackEnd` on Render)
- `WA_CREDENTIALS_ENCRYPTION_KEY` (required 32-byte hex/base64 AES-256-GCM key)
- `META_APP_ID`
- `META_APP_SECRET`
- `META_VERIFY_TOKEN`
- `META_EMBEDDED_SIGNUP_CONFIG_ID` (optional Facebook Login for Business config ID)
- `META_EMBEDDED_REDIRECT_URI=https://www.bizwapp.com/whatsapp/callback`

### Frontend (`Bizwapp` on Vercel)
- `NEXT_PUBLIC_API_URL=https://api.bizwapp.com`
- `NEXT_PUBLIC_SOCKET_URL=https://api.bizwapp.com`
- No Meta App secrets or WhatsApp access tokens are ever placed in frontend environment variables or browser storage.
