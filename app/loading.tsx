import { Loader2 } from "lucide-react";

export default function GlobalLoading() {
  return (
    <div className="flex min-h-[60vh] items-center justify-center bg-[#F8FAFC]">
      <div className="flex items-center gap-2.5 text-sm font-medium text-[#475569]">
        <Loader2 className="h-5 w-5 animate-spin text-[#00875A]" />
        <span>Loading BizWapp...</span>
      </div>
    </div>
  );
}
