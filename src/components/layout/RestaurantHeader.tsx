
type RestaurantHeaderProps = {
  name: string;
  tagline: string;
};

function RestaurantHeader({
  name,
  tagline,
}: RestaurantHeaderProps) {
  return (
    <header className="relative overflow-hidden text-center px-4 pt-7 pb-6">
      <div className="absolute inset-0 bg-gradient-to-b from-red-950/80 via-red-950/30 to-transparent pointer-events-none" />

      <div className="relative">
        <div className="flex items-center justify-center gap-3 mb-3">
          <span className="h-px w-10 sm:w-16 bg-gradient-to-r from-transparent to-amber-400" />

          <span className="text-amber-300 text-xs tracking-[0.35em] uppercase font-semibold">
            Fresh • Hygienic • Delicious
          </span>

          <span className="h-px w-10 sm:w-16 bg-gradient-to-l from-transparent to-amber-400" />
        </div>

        <h1 className="text-4xl sm:text-5xl md:text-6xl font-black tracking-tight text-transparent bg-clip-text bg-gradient-to-b from-red-100 via-red-300 to-red-500 drop-shadow-lg">
          {name}
        </h1>

        <div className="flex items-center justify-center gap-2 mt-3">
          <span className="text-amber-400">✦</span>

          <p className="text-base sm:text-xl font-semibold text-amber-200 tracking-wide">
            {tagline}
          </p>

          <span className="text-amber-400">✦</span>
        </div>

        <div className="h-1 w-24 mx-auto mt-5 rounded-full bg-gradient-to-r from-transparent via-amber-400 to-transparent" />
      </div>
    </header>
  );
}

export default RestaurantHeader;
