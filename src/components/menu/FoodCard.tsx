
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
    <div className={`bg-zinc-900 rounded-xl overflow-hidden shadow-lg flex flex-col ${
      !isAvailable ? "opacity-90" : "hover:shadow-red-500/20"
    }`}>
      <div className="h-20 sm:h-24 bg-gradient-to-br from-red-700 via-red-600 to-orange-500 flex items-center justify-center">
        <span className="text-3xl sm:text-4xl">🍽️</span>
      </div>

      <div className="p-2.5 sm:p-3 flex flex-col flex-1">
        <div className="flex items-center justify-between gap-1">
          <span className="text-green-400 font-semibold text-[9px] sm:text-[10px]">
            🟢 Pure Veg
          </span>

          <span className="bg-yellow-500 text-black px-1.5 py-0.5 rounded-full text-[8px] sm:text-[9px] font-bold">
            ⭐ Popular
          </span>
        </div>

        <h2 className="text-sm sm:text-base font-bold text-white mt-1.5 line-clamp-2 leading-tight">
          {name}
        </h2>

        <p className="text-gray-400 mt-1 text-[10px] sm:text-xs line-clamp-2 leading-tight min-h-[26px]">
          {description}
        </p>

        <div className="mt-2">
          {availability.status === "available" && (
            <span className="inline-block bg-green-900/50 text-green-400 px-2 py-1 rounded-md text-[10px] font-bold">
              ✓ Available
            </span>
          )}

          {availability.status === "coming-soon" && (
            <div className="bg-yellow-900/30 border border-yellow-700/40 rounded-lg p-2">
              <p className="text-yellow-400 text-[10px] font-bold">
                ⏰ Coming soon
              </p>
              <p className="text-yellow-200 text-[10px] mt-1">
                Available {availability.nextAvailableText}
              </p>
            </div>
          )}

          {availability.status === "out-of-stock" && (
            <span className="inline-block bg-red-900/40 text-red-400 px-2 py-1 rounded-md text-[10px] font-bold">
              ✕ Out of stock
            </span>
          )}
        </div>

        <div className="flex items-center justify-between mt-auto pt-3 gap-1">
          <p className="text-base sm:text-lg font-bold text-yellow-400">
            ₹{price}
          </p>

          {quantity === 0 ? (
            <button
              type="button"
              disabled={!isAvailable}
              onClick={() => {
                if (isAvailable) {
                  addItem({ id, name, price });
                }
              }}
              className={`px-3 py-1.5 rounded-lg font-bold text-xs transition ${
                isAvailable
                  ? "bg-red-600 hover:bg-red-700 text-white"
                  : "bg-zinc-700 text-zinc-400 cursor-not-allowed"
              }`}
            >
              {isAvailable ? "Add" : "Unavailable"}
            </button>
          ) : (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={() => decreaseItem(id)}
                className="bg-red-600 hover:bg-red-700 w-7 h-7 rounded-full text-base font-bold"
              >
                −
              </button>

              <span className="text-sm font-bold w-5 text-center">
                {quantity}
              </span>

              <button
                type="button"
                disabled={!isAvailable}
                onClick={() => {
                  if (isAvailable) {
                    addItem({ id, name, price });
                  }
                }}
                className={`w-7 h-7 rounded-full text-base font-bold ${
                  isAvailable
                    ? "bg-green-600 hover:bg-green-700"
                    : "bg-zinc-700 text-zinc-400 cursor-not-allowed"
                }`}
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
