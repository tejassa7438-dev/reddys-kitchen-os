
interface Props {
  value: number;
}

export default function Progress({ value }: Props) {
  const safeValue = Math.min(100, Math.max(0, value));

  return (
    <div
      className="
        w-full h-4
        bg-[#250910]
        border border-[#713044]
        rounded-full
        overflow-hidden
        shadow-inner
      "
      role="progressbar"
      aria-valuenow={safeValue}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className="
          h-full
          rounded-full
          bg-gradient-to-r from-[#8f1028] via-[#c8102e] to-[#e7bd68]
          transition-all duration-700
          shadow-[0_0_12px_rgba(200,16,46,0.35)]
        "
        style={{ width: `${safeValue}%` }}
      />
    </div>
  );
}
