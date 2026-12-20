import { cn } from "@/lib/utils";

export function BrandMark({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/20 bg-gradient-to-br from-violet-600 via-indigo-600 to-blue-600 shadow-[0_0_24px_-4px_rgba(139,92,246,0.75)]",
        className
      )}
    >
      <svg
        viewBox="0 0 24 24"
        fill="none"
        className="h-5 w-5 text-white"
        aria-hidden="true"
      >
        <path
          d="M4 14.5C6.5 14.5 7.5 7 10 7C12.5 7 12.5 17 15 17C17.5 17 18.5 9.5 20 9.5"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="10" cy="7" r="1.6" fill="#67E8F9" />
        <circle cx="15" cy="17" r="1.6" fill="#C4B5FD" />
      </svg>
    </div>
  );
}

