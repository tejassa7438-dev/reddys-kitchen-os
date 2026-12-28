
import {
  useMemo,
  useState,
} from "react";

import {
  useNavigate,
} from "react-router-dom";

import {
  customerAuth,
  ensureCustomerAuth,
} from "../../services/firebase";

import {
  useCartStore,
} from "../../store/cartStore";

import {
  useTableStore,
} from "../../store/tableStore";

import {
  orderService,
} from "../../services/orderService";

import type {
  Order,
  OrderItem,
} from "../../types/order";


function CheckoutPage() {

  const navigate = useNavigate();

  const {
    items,
    clearCart,
  } = useCartStore();

  const {
    table,
    tableSessionId,
  } = useTableStore();

  const [
    customerName,
    setCustomerName,
  ] = useState("");

  const [
    phone,
    setPhone,
  ] = useState("");

  const [
    instructions,
    setInstructions,
  ] = useState("");

  const [
    placingOrder,
    setPlacingOrder,
  ] = useState(false);


  // TOTAL

  const total = useMemo(() => {

    return items.reduce(
      (sum, item) =>
        sum + item.price * item.quantity,
      0
    );

  }, [items]);


  // PLACE ORDER

  const placeOrder = async () => {

    if (items.length === 0) {
      alert("Your cart is empty.");
      return;
    }

    if (
      !Number.isInteger(table) ||
      table < 1
    ) {
      alert(
        "Table information is missing. Please reload the menu."
      );
      return;
    }

    if (
      !tableSessionId ||
      typeof tableSessionId !== "string"
    ) {
      alert(
        "Table session not found. Please reload the menu."
      );
      return;
    }

    if (!customerName.trim()) {
      alert("Please enter your name.");
      return;
    }

    if (placingOrder) {
      return;
    }

    setPlacingOrder(true);

    try {

      // CUSTOMER AUTHENTICATION

      const customerUid =
        await ensureCustomerAuth();

      const currentCustomer =
        customerAuth.currentUser;

      if (!currentCustomer) {
        throw new Error(
          "Customer session could not be found. Please reload the menu."
        );
      }

      if (!currentCustomer.isAnonymous) {
        throw new Error(
          "Customer session is invalid. Please reload the menu."
        );
      }

      if (
        currentCustomer.uid !== customerUid
      ) {
        throw new Error(
          "Customer authentication changed. Please reload the menu."
        );
      }


      // CART → ORDER ITEMS

      const orderItems: OrderItem[] =
        items.map((item) => ({
          id: String(item.id),
          name: item.name,
          price: item.price,
          quantity: item.quantity,
        }));


      // CREATED TIME

      const createdAt =
        new Date().toISOString();


      // FIRST BATCH

      const batch = {

        id: `${Date.now()}-batch-1`,

        items: orderItems,

        status: "Pending" as const,

        createdAt,

      };


      // BUILD ORDER

      const order: Order = {

        id: Date.now().toString(),

        table,

        tableSessionId,

        customerUid: currentCustomer.uid,

        customerName: customerName.trim(),

        phone: phone.trim(),

        instructions: instructions.trim(),

        items: orderItems,

        batches: [batch],

        total,

        status: "Pending",

        paymentStatus: "Unpaid",

        paymentMethod: null,

        paidAt: null,

        createdAt,

      };


      // FINAL DEBUG

      console.log(
        "========== CUSTOMER ORDER =========="
      );

      console.log(
        "Customer UID:",
        currentCustomer.uid
      );

      console.log(
        "Order UID:",
        order.customerUid
      );

      console.log(
        "Anonymous:",
        currentCustomer.isAnonymous
      );

      console.log(
        "Table:",
        order.table
      );

      console.log(
        "Table Session:",
        order.tableSessionId
      );

      console.log(
        "===================================="
      );


      // CREATE / APPEND ORDER

      const orderId =
        await orderService.placeOrder(order);


      // SAVE ACTIVE ORDER

      localStorage.setItem(
        "activeOrderId",
        orderId
      );

      localStorage.setItem(
        `activeOrderId_table_${table}`,
        orderId
      );


      // CLEAR CART

      clearCart();


      // OPEN ORDER TRACKING

      navigate(
        `/track/${orderId}`,
        {
          replace: true,
        }
      );

    } catch (error) {

      console.error(
        "Customer order error:",
        error
      );

      if (error instanceof Error) {

        switch (error.message) {

          case "ORDER_OWNER_MISMATCH":

            alert(
              "This order belongs to another customer session. Please reload the menu."
            );

            break;

          case "TABLE_SESSION_MISMATCH":

            alert(
              "This table session has changed. Please reload the menu."
            );

            break;

          case "ORDER_ALREADY_COMPLETED":

            alert(
              "That order has already been completed. A new order will be created."
            );

            break;

          case "ORDER_ALREADY_PAID":

            alert(
              "That order has already been paid. A new order will be created."
            );

            break;

          case "EXISTING_ORDER_NOT_FOUND":

            alert(
              "The previous order could not be found. Please try again."
            );

            break;

          default:

            alert(
              error.message ||
              "Unable to place your order. Please try again."
            );

            break;

        }

      } else {

        alert(
          "Unable to place your order. Please try again."
        );

      }

    } finally {

      setPlacingOrder(false);

    }

  };


  // ROYAL RED CHECKOUT UI

  return (

    <div className="
      min-h-screen
      bg-[#250910]
      text-[#fff3e5]
      px-4 py-6 sm:px-6 sm:py-10
    ">

      <div className="max-w-3xl mx-auto">

        {/* BACK */}

        <button
          type="button"
          onClick={() => navigate("/cart")}
          className="
            inline-flex items-center gap-2
            text-[#e7bd68]
            hover:text-[#fff3e5]
            font-semibold
            mb-7
            transition-colors
          "
        >
          <span className="text-xl">←</span>
          Back to Cart
        </button>


        {/* HEADER */}

        <div className="
          relative overflow-hidden
          rounded-2xl
          border border-[#713044]
          bg-gradient-to-br
          from-[#650d1c]
          via-[#451421]
          to-[#250910]
          p-6 sm:p-8
          shadow-xl shadow-black/30
        ">

          <div className="
            absolute -right-10 -top-16
            w-48 h-48
            rounded-full
            bg-red-500/10
            blur-2xl
          " />

          <div className="relative">

            <p className="
              text-[#e7bd68]
              text-xs
              font-bold
              tracking-[0.3em]
              uppercase
              mb-2
            ">
              Reddy's Kitchen
            </p>

            <h1 className="
              text-3xl sm:text-4xl
              font-black
              text-[#fff3e5]
            ">
              Checkout
            </h1>

            <p className="
              mt-3
              text-[#e7bd68]
              font-semibold
            ">
              Table {table}
            </p>

            <p className="
              mt-1
              text-sm
              text-[#c8aeb4]
            ">
              Almost there! Confirm your details below.
            </p>

          </div>

        </div>


        {/* CUSTOMER DETAILS */}

        <div className="
          mt-7
          bg-[#35101a]
          border border-[#713044]
          rounded-2xl
          p-5 sm:p-7
          shadow-lg shadow-black/20
        ">

          <div className="mb-6">

            <p className="
              text-[#e7bd68]
              text-xs
              font-bold
              tracking-[0.2em]
              uppercase
            ">
              Your information
            </p>

            <h2 className="
              text-2xl
              font-bold
              mt-2
              text-[#fff3e5]
            ">
              Customer Details
            </h2>

          </div>


          <div className="space-y-5">

            {/* NAME */}

            <div>

              <label
                htmlFor="customer-name"
                className="
                  block
                  text-sm
                  font-semibold
                  text-[#fff3e5]
                  mb-2
                "
              >
                Customer Name
                <span className="text-red-400 ml-1">*</span>
              </label>

              <input
                id="customer-name"
                type="text"
                placeholder="Enter your name"
                value={customerName}
                onChange={(event) =>
                  setCustomerName(event.target.value)
                }
                disabled={placingOrder}
                className="
                  w-full
                  bg-[#250910]
                  text-[#fff3e5]
                  placeholder:text-[#a98b94]
                  rounded-xl
                  p-4
                  border border-[#713044]
                  outline-none
                  focus:border-[#e7bd68]
                  focus:ring-2
                  focus:ring-[#e7bd68]/20
                  disabled:opacity-50
                  transition-all
                "
              />

            </div>


            {/* PHONE */}

            <div>

              <label
                htmlFor="customer-phone"
                className="
                  block
                  text-sm
                  font-semibold
                  text-[#fff3e5]
                  mb-2
                "
              >
                Phone Number

                <span className="
                  text-[#c8aeb4]
                  ml-2
                  font-normal
                ">
                  Optional
                </span>
              </label>

              <input
                id="customer-phone"
                type="tel"
                placeholder="Enter phone number"
                value={phone}
                onChange={(event) =>
                  setPhone(event.target.value)
                }
                disabled={placingOrder}
                className="
                  w-full
                  bg-[#250910]
                  text-[#fff3e5]
                  placeholder:text-[#a98b94]
                  rounded-xl
                  p-4
                  border border-[#713044]
                  outline-none
                  focus:border-[#e7bd68]
                  focus:ring-2
                  focus:ring-[#e7bd68]/20
                  disabled:opacity-50
                  transition-all
                "
              />

            </div>


            {/* INSTRUCTIONS */}

            <div>

              <label
                htmlFor="order-instructions"
                className="
                  block
                  text-sm
                  font-semibold
                  text-[#fff3e5]
                  mb-2
                "
              >
                Special Instructions

                <span className="
                  text-[#c8aeb4]
                  ml-2
                  font-normal
                ">
                  Optional
                </span>
              </label>

              <textarea
                id="order-instructions"
                rows={4}
                placeholder="Any special requests for your order?"
                value={instructions}
                onChange={(event) =>
                  setInstructions(event.target.value)
                }
                disabled={placingOrder}
                className="
                  w-full
                  bg-[#250910]
                  text-[#fff3e5]
                  placeholder:text-[#a98b94]
                  rounded-xl
                  p-4
                  border border-[#713044]
                  outline-none
                  focus:border-[#e7bd68]
                  focus:ring-2
                  focus:ring-[#e7bd68]/20
                  resize-none
                  disabled:opacity-50
                  transition-all
                "
              />

            </div>

          </div>

        </div>


        {/* ORDER SUMMARY */}

        <div className="
          mt-7
          bg-[#35101a]
          border border-[#713044]
          rounded-2xl
          p-5 sm:p-7
          shadow-lg shadow-black/20
        ">

          <div className="
            flex items-center
            justify-between
            gap-3
            mb-6
          ">

            <div>

              <p className="
                text-[#e7bd68]
                text-xs
                font-bold
                tracking-[0.2em]
                uppercase
              ">
                Review
              </p>

              <h2 className="
                text-2xl
                font-bold
                mt-1
              ">
                Order Summary
              </h2>

            </div>

            <span className="
              bg-[#650d1c]
              border border-[#e7bd68]/30
              text-[#e7bd68]
              rounded-full
              px-3 py-2
              text-sm
              font-bold
            ">
              {items.length} items
            </span>

          </div>


          {items.length === 0 ? (

            <p className="text-[#c8aeb4]">
              Your cart is empty.
            </p>

          ) : (

            <>

              <div className="space-y-4">

                {items.map((item) => (

                  <div
                    key={item.id}
                    className="
                      flex
                      justify-between
                      items-start
                      gap-4
                      border-b
                      border-[#713044]/60
                      pb-4
                    "
                  >

                    <div className="min-w-0">

                      <p className="
                        text-[#fff3e5]
                        font-semibold
                        break-words
                      ">
                        {item.name}
                      </p>

                      <p className="
                        text-sm
                        text-[#c8aeb4]
                        mt-1
                      ">
                        ₹{item.price} × {item.quantity}
                      </p>

                    </div>

                    <span className="
                      text-[#e7bd68]
                      font-bold
                      whitespace-nowrap
                    ">
                      ₹{item.price * item.quantity}
                    </span>

                  </div>

                ))}

              </div>


              <div className="
                mt-6 pt-5
                border-t border-[#713044]
                flex justify-between
                items-center
                gap-4
              ">

                <span className="
                  text-lg
                  font-bold
                  text-[#fff3e5]
                ">
                  Total Amount
                </span>

                <span className="
                  text-2xl sm:text-3xl
                  font-black
                  text-[#e7bd68]
                  whitespace-nowrap
                ">
                  ₹{total}
                </span>

              </div>

            </>

          )}

        </div>


        {/* PLACE ORDER */}

        <button
          type="button"
          onClick={placeOrder}
          disabled={
            items.length === 0 ||
            placingOrder
          }
          className="
            w-full
            mt-7
            py-4
            px-5
            rounded-xl
            text-lg sm:text-xl
            font-black
            tracking-wide
            text-white
            bg-gradient-to-r
            from-red-700
            to-red-600
            hover:from-red-600
            hover:to-red-500
            border border-red-400/20
            shadow-lg
            shadow-red-950/40
            transition-all
            active:scale-[0.99]
            disabled:opacity-50
            disabled:cursor-not-allowed
          "
        >

          {placingOrder
            ? "Placing Your Order..."
            : "Confirm & Place Order"}

        </button>


        <div className="
          mt-5
          text-center
          bg-[#35101a]/70
          border border-[#713044]/60
          rounded-xl
          p-4
        ">

          <p className="
            text-[#c8aeb4]
            text-sm
          ">
            Payment will be handled after your order is served.
          </p>

          <p className="
            text-[#e7bd68]
            text-xs
            font-semibold
            mt-2
          ">
            Thank you for choosing Reddy's Kitchen!
          </p>

        </div>

      </div>

    </div>

  );

}


export default CheckoutPage;
