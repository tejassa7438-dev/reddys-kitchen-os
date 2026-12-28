
import { useEffect, useState } from "react";
import { categoryService } from "../../services/categoryService";

type Props = {
  selected: string;
  onSelect: (category: string) => void;
};

const defaultCategories = [
  "Soup",
  "Burger",
  "Momos",
  "Sandwich",
  "Pizza",
  "Pasta",
  "Starters",
  "South Indian",
  "Biryani",
  "Rice & Noodles",
  "Main Course",
  "Drinks",
];

function CategoryTabs({ selected, onSelect }: Props) {
  const [categories, setCategories] =
    useState<string[]>(defaultCategories);

  useEffect(() => {
    const unsubscribe = categoryService.subscribe((data) => {
      if (data.length > 0) {
        setCategories(data);
      }
    });

    return unsubscribe;
  }, []);

  const allCategories = ["All", ...categories];

  return (
    <div
      className="
        flex gap-3
        overflow-x-auto
        pb-3
        scrollbar-hide
        items-center
      "
      role="group"
      aria-label="Menu categories"
    >
      {allCategories.map((cat) => {
        const isSelected = selected === cat;

        return (
          <button
            key={cat}
            type="button"
            aria-pressed={isSelected}
            onClick={() => onSelect(cat)}
            className={`
              px-5 py-2.5
              rounded-full
              whitespace-nowrap
              text-sm font-semibold
              border
              transition-all duration-200
              active:scale-95
              ${
                isSelected
                  ? "bg-gradient-to-r from-red-700 to-red-600 text-white border-red-400/40 shadow-lg shadow-red-950/40"
                  : "bg-[#35101a] text-[#c8aeb4] border-[#713044] hover:border-[#e7bd68]/60 hover:text-[#fff3e5]"
              }
            `}
          >
            {cat}
          </button>
        );
      })}
    </div>
  );
}

export default CategoryTabs;
