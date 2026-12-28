
import { useNavigate } from "react-router-dom";
import { useCartStore } from "../../store/cartStore";

function CartPage() {
  const navigate = useNavigate();
  const { items, addItem, decreaseItem } = useCartStore();

  const total = items.reduce(
    (sum, item) => sum + item.price * item.quantity,
    0
  );

  return (
    <div className="min-h-screen bg-gradient-to-b from-[#250910] via-[#300c17] to-[#1b070d] text-[#fff3e5] p-4 sm:p-6">

      <div className="max-w-4xl mx-auto">

        <button
          type="button"
          onClick={() => navigate("/menu")}
          className="mb-7 text-[#e7bd68] hover:text-white font-semibold transition"
        >
          ← Back to Menu
        </button>

        <div className="text-center mb-8">
          <p className="text-amber-300 text-xs tracking-[0.3em] uppercase font-semibold">
            Reddy's Kitchen
          </p>

          <h1 className="text-3xl sm:text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-red-200 via-red-400 to-red-600 mt-2">
            🛒 Your Cart
          </h1>

          <p className="text-[#c8aeb4] mt-2">
            Review your delicious selection
          </p>
        </div>

        {items.length === 0 ? (
          <div className="bg-[#35101a] border border-[#713044] rounded-3xl p-10 text-center shadow-xl">
            <div className="text-6xl mb-5">🍽️</div>

            <h2 className="text-2xl font-bold text-[#fff3e5]">
              Your cart is empty
            </h2>

            <p className="text-[#c8aeb4] mt-3">
              Your favourite dishes are waiting for you.
            </p>

            <button
              type="button"
              onClick={() => navigate("/menu")}
              className="mt-7 bg-gradient-to-r from-red-700 to-red-600 hover:from-red-600 hover:to-red-500 px-7 py-3 rounded-xl font-bold text-white transition"
            >
              Explore Menu
            </button>
          </div>
        ) : (
          <>
            <div className="space-y-4">
              {items.map((item) => (
                <div
                  key={item.id}
                  className="bg-[#35101a] border border-[#713044] rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:justify-between sm:items-center gap-4 shadow-lg shadow-black/20"
                >
                  <div className="min-w-0">
                    <h2 className="text-lg sm:text-xl font-bold text-[#fff3e5]">
                      {item.name}
                    </h2>

                    <p className="text-[#e7bd68] mt-2 font-semibold">
                      ₹{item.price} each
                    </p>

                    <p className="text-[#a98b94] text-xs mt-1">
                      Item total: ₹{item.price * item.quantity}
                    </p>
                  </div>

                  <div className="flex items-center gap-4 self-start sm:self-auto bg-[#250910] border border-[#713044] rounded-xl p-2">
                    <button
                      type="button"
                      aria-label={`Decrease quantity of ${item.name}`}
                      onClick={() => decreaseItem(item.id)}
                      className="bg-[#650d1c] hover:bg-red-700 w-10 h-10 rounded-lg text-white text-xl font-bold transition"
                    >
                      −
                    </button>

                    <span className="text-xl font-bold text-[#fff3e5] w-6 text-center">
                      {item.quantity}
                    </span>

                    <button
                      type="button"
                      aria-label={`Increase quantity of ${item.name}`}
                      onClick={() =>
                        addItem({
                          id: item.id,
                          name: item.name,
                          price: item.price,
                        })
                      }
                      className="bg-green-700 hover:bg-green-600 w-10 h-10 rounded-lg text-white text-xl font-bold transition"
                    >
                      +
                    </button>
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-8 bg-[#35101a] border border-[#713044] rounded-2xl p-5 sm:p-7 shadow-xl">
              <div className="flex justify-between items-center gap-3">
                <span className="text-lg sm:text-xl font-bold">
                  Grand Total
                </span>

                <span className="text-2xl sm:text-3xl font-black text-[#e7bd68]">
                  ₹{total}
                </span>
              </div>

              <button
                type="button"
                onClick={() => navigate("/checkout")}
                className="w-full mt-7 bg-gradient-to-r from-red-700 to-red-600 hover:from-red-600 hover:to-red-500 py-4 rounded-xl text-lg font-bold text-white shadow-lg shadow-red-950/40 transition active:scale-[0.98]"
              >
                Proceed to Checkout →
              </button>

              <p className="text-center text-xs text-[#a98b94] mt-4">
                Freshly prepared with care at Reddy's Kitchen
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}

export default CartPage;
