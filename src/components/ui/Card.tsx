
import type { ReactNode } from "react";

interface Props {
  children: ReactNode;
  className?: string;
}

export default function Card({
  children,
  className = "",
}: Props) {
  return (
    <div
      className={`
        bg-[#35101a]
        rounded-2xl
        border border-[#713044]
        shadow-lg shadow-black/30
        p-6
        transition-colors duration-200
        ${className}
      `}
    >
      {children}
    </div>
  );
}
