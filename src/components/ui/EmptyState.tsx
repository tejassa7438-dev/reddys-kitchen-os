
export default function EmptyState() {
  return (
    <div className="min-h-[40vh] flex items-center justify-center px-4">
      <div className="
        w-full max-w-md
        bg-[#35101a]
        border border-[#713044]
        rounded-2xl
        shadow-xl shadow-black/30
        p-8
        text-center
      ">
        <div className="
          mx-auto mb-5
          w-16 h-16
          rounded-full
          bg-[#650d1c]
          border border-[#e7bd68]/30
          flex items-center justify-center
        ">
          <span className="text-3xl text-[#e7bd68]">✦</span>
        </div>

        <h2 className="text-xl font-bold text-[#fff3e5]">
          Nothing here yet
        </h2>

        <p className="text-[#c8aeb4] text-sm mt-2">
          There is no information to display right now.
        </p>
      </div>
    </div>
  );
}
