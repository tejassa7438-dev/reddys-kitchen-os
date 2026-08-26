import { useCartStore } from "../../store/cartStore";

type FoodCardProps = {
  id: string;
  name: string;
  description: string;
  price: number;
};

function FoodCard({
  id,
  name,
  description,
  price,
}: FoodCardProps) {

  const {
    items,
    addItem,
    decreaseItem,
  } =
    useCartStore();


  const cartItem =
    items.find(
      (item) =>
        item.id === id
    );


  const quantity =
    cartItem?.quantity ?? 0;


  return (

    <div className="bg-zinc-900 rounded-xl overflow-hidden shadow-lg hover:shadow-red-500/20 transition-all duration-200 flex flex-col">

      {/* ================================= */}
      {/* IMAGE */}
      {/* ================================= */}

      <div className="h-20 sm:h-24 bg-gradient-to-br from-red-700 via-red-600 to-orange-500 flex items-center justify-center">

        <span className="text-3xl sm:text-4xl">
          🍽️
        </span>

      </div>


      {/* ================================= */}
      {/* CONTENT */}
      {/* ================================= */}

      <div className="p-2.5 sm:p-3 flex flex-col flex-1">

        {/* TAGS */}

        <div className="flex items-center justify-between gap-1">

          <span className="text-green-400 font-semibold text-[9px] sm:text-[10px]">
            🟢 Pure Veg
          </span>


          <span className="bg-yellow-500 text-black px-1.5 py-0.5 rounded-full text-[8px] sm:text-[9px] font-bold">
            ⭐ Popular
          </span>

        </div>


        {/* NAME */}

        <h2 className="text-sm sm:text-base font-bold text-white mt-1.5 line-clamp-2 leading-tight">
          {name}
        </h2>


        {/* DESCRIPTION */}

        <p className="text-gray-400 mt-1 text-[10px] sm:text-xs line-clamp-2 leading-tight min-h-[26px]">
          {description}
        </p>


        {/* ================================= */}
        {/* PRICE + CART */}
        {/* ================================= */}

        <div className="flex items-center justify-between mt-2 gap-1">

          <p className="text-base sm:text-lg font-bold text-yellow-400">
            ₹{price}
          </p>


          {quantity === 0 ? (

            <button
              type="button"
              onClick={() =>
                addItem({
                  id,
                  name,
                  price,
                })
              }
              className="bg-red-600 hover:bg-red-700 active:bg-red-800 px-3 py-1.5 rounded-lg font-bold text-xs transition"
            >
              Add
            </button>

          ) : (

            <div className="flex items-center gap-1.5">

              <button
                type="button"
                onClick={() =>
                  decreaseItem(id)
                }
                className="bg-red-600 hover:bg-red-700 active:bg-red-800 w-7 h-7 rounded-full text-base font-bold"
              >
                −
              </button>


              <span className="text-sm font-bold w-5 text-center">
                {quantity}
              </span>


              <button
                type="button"
                onClick={() =>
                  addItem({
                    id,
                    name,
                    price,
                  })
                }
                className="bg-green-600 hover:bg-green-700 active:bg-green-800 w-7 h-7 rounded-full text-base font-bold"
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