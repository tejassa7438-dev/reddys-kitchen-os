
type Props = {
  value: string;
  onChange: (value: string) => void;
};

function SearchBar({ value, onChange }: Props) {
  return (
    <div className="relative w-full">
      <span className="absolute left-4 top-1/2 -translate-y-1/2 text-[#e7bd68] text-lg pointer-events-none">
        ⌕
      </span>

      <input
        type="search"
        aria-label="Search menu items"
        placeholder="Search your favourite dish..."
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="
          w-full
          bg-[#35101a]
          text-[#fff3e5]
          placeholder:text-[#a98b94]
          rounded-xl
          pl-12 pr-5 py-4
          outline-none
          border border-[#713044]
          focus:border-[#e7bd68]
          focus:ring-2 focus:ring-[#e7bd68]/20
          shadow-lg shadow-black/20
          transition-all duration-200
        "
      />
    </div>
  );
}

export default SearchBar;
