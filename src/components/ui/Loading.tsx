
export default function Loading() {
  return (
    <div className="min-h-[40vh] flex flex-col items-center justify-center gap-4">
      <div className="relative h-14 w-14">
        <div className="absolute inset-0 rounded-full border-4 border-[#713044]" />
        <div className="absolute inset-0 rounded-full border-4 border-transparent border-t-[#e7bd68] border-r-[#c8102e] animate-spin" />
      </div>

      <p className="text-[#e7bd68] font-semibold tracking-widest text-sm uppercase">
        Reddy's Kitchen
      </p>

      <p className="text-[#c8aeb4] text-sm">
        Preparing something delicious...
      </p>
    </div>
  );
}
