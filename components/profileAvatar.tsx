"use client";

import { useAuth } from "@/contexts/AuthContext";

const ProfileAvatar = () => {
  const { user } = useAuth();

  const first = user?.firstName?.[0] || "";
  const last = user?.lastName?.[0] || "";
  const initials = `${first}${last}`.toUpperCase() || (user?.email?.[0] || "").toUpperCase();

  return (
    <div className="flex items-center gap-2">
      {initials && (
        <div className="flex h-6 w-6 items-center justify-center rounded-full bg-[#00875A] text-xs font-semibold text-white">
          {initials}
        </div>
      )}
    </div>
  );
};

export default ProfileAvatar;
