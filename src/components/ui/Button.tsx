
import type { ButtonHTMLAttributes } from "react";

type Variant =
  | "primary"
  | "secondary"
  | "success"
  | "danger";

interface ButtonProps
  extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
}

const variants: Record<Variant, string> = {
  primary:
    "bg-gradient-to-r from-red-700 to-red-600 hover:from-red-600 hover:to-red-500 text-white border border-red-400/20 shadow-lg shadow-red-950/40",

  secondary:
    "bg-[#451421] hover:bg-[#5a1a2b] text-[#fff3e5] border border-[#713044]",

  success:
    "bg-green-700 hover:bg-green-600 text-white border border-green-500/30",

  danger:
    "bg-red-900 hover:bg-red-800 text-white border border-red-500/30",
};

export default function Button({
  variant = "primary",
  className = "",
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      {...props}
      className={`
        inline-flex
        items-center
        justify-center
        gap-2
        px-5
        py-3
        rounded-xl
        font-semibold
        tracking-wide
        transition-all
        duration-200
        active:scale-[0.98]
        focus-visible:outline-none
        focus-visible:ring-2
        focus-visible:ring-amber-400
        disabled:opacity-50
        disabled:cursor-not-allowed
        disabled:transform-none
        ${variants[variant]}
        ${className}
      `}
    >
      {children}
    </button>
  );
}
