"use client";

import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import {
  fetchProviderDiscovery,
  PROVIDER_LABELS,
  startSocialAuth,
  type AuthProviderId,
  type ProviderDiscovery,
} from "@/lib/auth-providers";

function GoogleIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17z"
      />
      <path
        fill="#34A853"
        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.37 24 12 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14z"
      />
      <path
        fill="#EA4335"
        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.37 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96z"
      />
    </svg>
  );
}

function AppleIcon() {
  return (
    <svg className="h-4 w-4 shrink-0 fill-current" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M16.365 1.43c0 1.14-.493 2.27-1.177 3.08-.744.9-1.99 1.57-2.987 1.57-.12 0-.23-.02-.3-.03-.01-.06-.04-.22-.04-.39 0-1.15.572-2.27 1.206-2.98.804-.94 2.142-1.64 3.248-1.68.03.13.05.28.05.43zm4.565 15.71c-.03.07-.463 1.58-1.518 3.12-.945 1.34-1.94 2.71-3.43 2.71-1.517 0-1.9-.88-3.63-.88-1.698 0-2.302.91-3.67.91-1.377 0-2.332-1.26-3.428-2.8-1.287-1.82-2.323-4.63-2.323-7.28 0-4.28 2.797-6.55 5.552-6.55 1.448 0 2.675.95 3.6.95.865 0 2.222-1.01 3.902-1.01.613 0 2.886.06 4.374 2.19-.13.09-2.383 1.37-2.383 4.19 0 3.26 2.854 4.42 2.955 4.45z" />
    </svg>
  );
}

function FacebookIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#1877F2"
        d="M24 12.073c0-6.627-5.373-12-12-12s-12 5.373-12 12c0 5.99 4.388 10.954 10.125 11.854v-8.385H7.078v-3.47h3.047V9.43c0-3.007 1.792-4.669 4.533-4.669 1.312 0 2.686.235 2.686.235v2.953H15.83c-1.491 0-1.956.925-1.956 1.874v2.25h3.328l-.532 3.47h-2.796v8.385C19.612 23.027 24 18.062 24 12.073z"
      />
    </svg>
  );
}

const ICONS: Record<AuthProviderId, () => React.ReactElement> = {
  google: GoogleIcon,
  apple: AppleIcon,
  facebook: FacebookIcon,
};

export function SocialAuthButtons({ disabled = false }: { disabled?: boolean }) {
  const [discovery, setDiscovery] = useState<ProviderDiscovery | null>(null);
  const [loadingProvider, setLoadingProvider] = useState<AuthProviderId | null>(null);

  useEffect(() => {
    let active = true;
    void fetchProviderDiscovery().then((d) => {
      if (active) setDiscovery(d);
    });
    return () => {
      active = false;
    };
  }, []);

  // Only show providers that are actually configured and reachable; never dead buttons.
  const providers: AuthProviderId[] = [];
  if (discovery) {
    for (const id of discovery.providers) providers.push(id);
    if (discovery.legacyGoogle && !providers.includes("google")) providers.unshift("google");
  }

  if (!discovery || providers.length === 0) return null;

  const handleClick = (id: AuthProviderId) => {
    setLoadingProvider(id);
    startSocialAuth(id, discovery, new URLSearchParams(window.location.search).get("returnTo"));
  };

  return (
    <div className="space-y-3">
      <div className="grid gap-2.5">
        {providers.map((id) => {
          const Icon = ICONS[id];
          const isBusy = loadingProvider === id;
          return (
            <button
              key={id}
              type="button"
              disabled={disabled || loadingProvider !== null}
              onClick={() => handleClick(id)}
              className="flex w-full items-center justify-center gap-2.5 rounded-xl border border-[#E2E8F0] bg-white px-4 py-2.5 text-sm font-semibold text-[#0F172A] shadow-xs hover:bg-slate-50 disabled:opacity-50 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#00875A]"
            >
              {isBusy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Icon />}
              <span>{PROVIDER_LABELS[id]}</span>
            </button>
          );
        })}
      </div>

      <div className="relative flex items-center py-1">
        <div className="flex-grow border-t border-[#E2E8F0]" />
        <span className="mx-3 shrink text-[11px] font-medium uppercase tracking-wider text-[#475569]">
          or continue with email
        </span>
        <div className="flex-grow border-t border-[#E2E8F0]" />
      </div>
    </div>
  );
}
