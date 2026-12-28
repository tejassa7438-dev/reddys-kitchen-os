
import { useCartStore } from "../../store/cartStore";
import type { MenuAvailabilityInfo } from "../../utils/menuAvailability";

type FoodCardProps = {
  id: string;
  name: string;
  description: string;
  price: number;
  availability: MenuAvailabilityInfo;
};

function FoodCard({
  id,
  name,
  description,
  price,
  availability,
}: FoodCardProps) {
  const { items, addItem, decreaseItem } = useCartStore();

  const cartItem = items.find((item) => item.id === id);
  const quantity = cartItem?.quantity ?? 0;

  const isAvailable = availability.status === "available";

  return (
    <div
      className={`
        bg-[#35101a]
        border border-[#713044]
        rounded-2xl
        overflow-hidden
        shadow-lg shadow-black/20
        flex flex-col
        transition-all duration-200
        ${isAvailable ? "hover:border-[#e7bd68]/50 hover:shadow-red-950/40" : "opacity-90"}
      `}
    >
      {/* DISH VISUAL */}

      <div className="h-24 sm:h-32 bg-gradient-to-br from-[#650d1c] via-[#a5102b] to-[#451421] flex items-center justify-center relative overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-t from-black/20 to-transparent" />

        <span className="relative text-4xl sm:text-5xl drop-shadow-lg">
          🍽️
        </span>

        <span className="absolute top-2 left-2 bg-black/30 border border-white/10 rounded-full px-2 py-1 text-[8px] sm:text-[9px] text-[#fff3e5] font-bold tracking-wide">
          REDDY'S SPECIAL
        </span>
      </div>

      {/* DISH DETAILS */}

      <div className="p-3 sm:p-4 flex flex-col flex-1">

        <div className="flex items-center justify-between gap-1">
          <span className="text-green-400 font-semibold text-[9px] sm:text-[10px]">
            ● Pure Veg
          </span>

          <span className="bg-[#e7bd68]/15 border border-[#e7bd68]/30 text-[#e7bd68] px-2 py-1 rounded-full text-[8px] sm:text-[9px] font-bold">
            ✦ SPECIAL
          </span>
        </div>

        <h2 className="text-sm sm:text-base font-bold text-[#fff3e5] mt-2 line-clamp-2 leading-tight">
          {name}
        </h2>

        <p className="text-[#c8aeb4] mt-1.5 text-[10px] sm:text-xs line-clamp-2 leading-relaxed min-h-[28px]">
          {description}
        </p>

        {/* AVAILABILITY */}

        <div className="mt-3">

          {availability.status === "available" && (
            <span className="inline-flex items-center gap-1 bg-green-500/10 border border-green-500/20 text-green-300 px-2 py-1 rounded-md text-[10px] font-bold">
              <span className="w-1.5 h-1.5 rounded-full bg-green-400" />
              Available
            </span>
          )}

          {availability.status === "coming-soon" && (
            <div className="bg-amber-500/10 border border-amber-500/30 rounded-lg p-2">
              <p className="text-amber-300 text-[10px] font-bold">
                ⏰ Coming Soon
              </p>

              <p className="text-amber-100/80 text-[10px] mt-1">
                Available {availability.nextAvailableText}
              </p>
            </div>
          )}

          {availability.status === "out-of-stock" && (
            <span className="inline-flex items-center gap-1 bg-red-500/10 border border-red-500/30 text-red-300 px-2 py-1 rounded-md text-[10px] font-bold">
              ✕ Out of Stock
            </span>
          )}

        </div>

        {/* PRICE AND CART CONTROLS */}

        <div className="flex items-center justify-between mt-auto pt-4 gap-1">

          <div>
            <p className="text-[9px] text-[#a98b94] uppercase tracking-wider">
              Price
            </p>

            <p className="text-base sm:text-xl font-black text-[#e7bd68]">
              ₹{price}
            </p>
          </div>

          {quantity === 0 ? (

            <button
              type="button"
              disabled={!isAvailable}
              onClick={() => {
                if (isAvailable) {
                  addItem({ id, name, price });
                }
              }}
              className={`
                px-3 sm:px-4
                py-2
                rounded-xl
                font-bold
                text-xs
                transition-all
                active:scale-95
                ${
                  isAvailable
                    ? "bg-gradient-to-r from-red-700 to-red-600 hover:from-red-600 hover:to-red-500 text-white shadow-md shadow-red-950/30"
                    : "bg-[#250910] border border-[#713044] text-[#a98b94] cursor-not-allowed"
                }
              `}
            >
              {isAvailable ? "+ Add" : "Unavailable"}
            </button>

          ) : (

            <div className="flex items-center gap-2 bg-[#250910] border border-[#713044] rounded-xl p-1">

              <button
                type="button"
                aria-label={`Decrease quantity of ${name}`}
                onClick={() => decreaseItem(id)}
                className="bg-[#650d1c] hover:bg-red-700 w-7 h-7 rounded-lg text-white text-lg font-bold transition"
              >
                −
              </button>

              <span className="text-sm font-bold text-[#fff3e5] w-5 text-center">
                {quantity}
              </span>

              <button
                type="button"
                aria-label={`Increase quantity of ${name}`}
                disabled={!isAvailable}
                onClick={() => {
                  if (isAvailable) {
                    addItem({ id, name, price });
                  }
                }}
                className={`
                  w-7 h-7
                  rounded-lg
                  text-lg
                  font-bold
                  transition
                  ${
                    isAvailable
                      ? "bg-green-700 hover:bg-green-600 text-white"
                      : "bg-[#451421] text-[#a98b94] cursor-not-allowed"
                  }
                `}
              >
                +
              </button>

            </div>

          )}

        </div>

      </div>
    </div>
  );
}

export default FoodCard;
