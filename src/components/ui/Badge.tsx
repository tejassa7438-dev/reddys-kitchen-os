
interface Props {
  status: "Pending" | "Preparing" | "Ready" | "Completed";
}

const styles = {
  Pending:
    "bg-amber-500/15 text-amber-300 border border-amber-500/40",
  Preparing:
    "bg-blue-500/15 text-blue-300 border border-blue-500/40",
  Ready:
    "bg-green-500/15 text-green-300 border border-green-500/40",
  Completed:
    "bg-[#713044]/40 text-[#e7bd68] border border-[#e7bd68]/30",
};

export default function Badge({ status }: Props) {
  return (
    <span
      className={`
        inline-flex items-center
        px-4 py-2
        rounded-full
        text-sm font-bold
        tracking-wide
        ${styles[status]}
      `}
    >
      {status}
    </span>
  );
}
