
import {
  useEffect,
  useRef,
  useState,
} from "react";

import { useNavigate } from "react-router-dom";

import { orderService } from "../../services/orderService";

import type {
  Order,
  OrderStatus,
} from "../../types/order";


function OrderSuccessPage() {

  const navigate = useNavigate();

  const [order, setOrder] =
    useState<Order | null>(null);

  const [loading, setLoading] =
    useState(true);

  const previousStatus =
    useRef<OrderStatus | null>(null);

  const readySoundPlayed =
    useRef(false);


  // LIVE ORDER

  useEffect(() => {

    const orderId =
      localStorage.getItem("activeOrderId");

    if (!orderId) {
      setLoading(false);
      return;
    }

    const unsubscribe =
      orderService.subscribeToOrder(
        orderId,
        (data) => {
          setOrder(data);
          setLoading(false);
        }
      );

    return () => unsubscribe();

  }, []);


  // READY SOUND

  useEffect(() => {

    if (!order) {
      return;
    }

    const currentStatus = order.status;

    if (previousStatus.current === null) {
      previousStatus.current = currentStatus;
      return;
    }

    if (
      currentStatus === "Ready" &&
      previousStatus.current !== "Ready" &&
      !readySoundPlayed.current
    ) {

      const audio = new Audio(
        "/sounds/order-ready.mp3"
      );

      audio.volume = 1;

      audio.play().catch((error) => {
        console.warn(
          "Order ready sound could not play:",
          error
        );
      });

      readySoundPlayed.current = true;

    }

    previousStatus.current = currentStatus;

  }, [order]);


  // TRACK ORDER

  const trackOrder = () => {

    if (!order?.id) {
      alert(
        "Order tracking information is unavailable."
      );
      return;
    }

    navigate(`/track/${order.id}`);

  };


  // STATUS COLOR

  const getStatusColor = () => {

    switch (order?.status) {

      case "Pending":
        return "text-amber-300";

      case "Preparing":
        return "text-blue-300";

      case "Ready":
        return "text-green-400";

      case "Completed":
        return "text-[#c8aeb4]";

      default:
        return "text-[#fff3e5]";

    }

  };


  // LOADING

  if (loading) {

    return (

      <div className="
        min-h-screen
        bg-[#250910]
        text-[#fff3e5]
        flex items-center justify-center
        px-5
      ">

        <div className="
          text-center
          bg-[#35101a]
          border border-[#713044]
          rounded-2xl
          p-8
          w-full max-w-sm
        ">

          <div className="text-5xl mb-5">
            🍳
          </div>

          <h1 className="
            text-2xl
            font-bold
          ">
            Loading Order...
          </h1>

          <p className="
            text-[#c8aeb4]
            mt-2
          ">
            Please wait...
          </p>

          <div className="
            w-10 h-10
            border-4
            border-[#713044]
            border-t-[#e7bd68]
            rounded-full
            animate-spin
            mx-auto mt-6
          " />

        </div>

      </div>

    );

  }


  // NO ORDER

  if (!order) {

    return (

      <div className="
        min-h-screen
        bg-[#250910]
        text-[#fff3e5]
        flex items-center justify-center
        px-5
      ">

        <div className="
          text-center
          bg-[#35101a]
          border border-[#713044]
          rounded-2xl
          p-8
          w-full max-w-md
          shadow-xl
        ">

          <div className="text-5xl mb-5">
            ⚠️
          </div>

          <h1 className="
            text-2xl
            font-bold
          ">
            Order Not Found
          </h1>

          <p className="
            text-[#c8aeb4]
            mt-2
          ">
            We couldn't find your order.
          </p>

          <button
            onClick={() => navigate("/")}
            className="
              mt-8
              w-full
              bg-gradient-to-r
              from-red-700 to-red-600
              hover:from-red-600 hover:to-red-500
              text-white
              px-8 py-4
              rounded-xl
              font-bold
              transition
            "
          >
            Back to Home
          </button>

        </div>

      </div>

    );

  }


  return (

    <div className="
      min-h-screen
      bg-[#250910]
      text-[#fff3e5]
      flex flex-col
      items-center
      justify-center
      px-5 py-10
    ">

      <div className="
        w-full max-w-md
      ">


        {/* SUCCESS HEADER */}

        <div className="
          text-center
          bg-gradient-to-br
          from-[#650d1c]
          via-[#451421]
          to-[#250910]
          border border-[#713044]
          rounded-3xl
          p-7 sm:p-9
          shadow-xl shadow-black/30
        ">

          <div className="
            mx-auto
            w-20 h-20
            rounded-full
            bg-green-500/15
            border border-green-400/40
            flex items-center justify-center
            text-5xl
          ">
            🎉
          </div>

          <p className="
            text-[#e7bd68]
            text-xs
            font-bold
            tracking-[0.3em]
            uppercase
            mt-6
          ">
            Reddy's Kitchen
          </p>

          <h1 className="
            text-3xl sm:text-4xl
            font-black
            text-[#fff3e5]
            mt-3
          ">
            Order Placed!
          </h1>

          <p className="
            text-[#c8aeb4]
            mt-4
            leading-relaxed
          ">
            Thank you for ordering from
          </p>

          <p className="
            text-[#e7bd68]
            font-black
            tracking-wide
            mt-1
          ">
            REDDY'S KITCHEN
          </p>

          <div className="
            h-1 w-20
            mx-auto mt-5
            rounded-full
            bg-gradient-to-r
            from-transparent
            via-[#e7bd68]
            to-transparent
          " />

        </div>


        {/* ORDER STATUS */}

        <div className="
          bg-[#35101a]
          border border-[#713044]
          rounded-2xl
          p-6
          mt-6
          shadow-lg shadow-black/20
        ">

          <div className="
            flex justify-between
            items-center
            gap-3
            mb-5
          ">

            <h2 className="
              text-lg
              font-bold
            ">
              Order Details
            </h2>

            <span className="
              text-xs
              text-[#e7bd68]
              font-bold
              tracking-wider
              uppercase
            ">
              Live Status
            </span>

          </div>


          <div className="
            flex justify-between
            items-center
            gap-3
            py-4
            border-y border-[#713044]/70
          ">

            <span className="text-[#c8aeb4]">
              Order Status
            </span>

            <span className={`
              font-bold
              ${getStatusColor()}
            `}>
              {order.status}
            </span>

          </div>


          <div className="
            flex justify-between
            mt-4
            gap-3
          ">

            <span className="text-[#c8aeb4]">
              Table
            </span>

            <span className="font-bold">
              {order.table}
            </span>

          </div>


          <div className="
            flex justify-between
            mt-4
            gap-3
          ">

            <span className="text-[#c8aeb4]">
              Estimated Time
            </span>

            <span className="
              text-[#e7bd68]
              font-semibold
            ">
              20–25 mins
            </span>

          </div>

        </div>


        {/* READY NOTIFICATION */}

        {order.status === "Ready" && (

          <div className="
            mt-6
            w-full
            bg-green-950/40
            border border-green-500/50
            rounded-2xl
            p-6
            text-center
            shadow-lg shadow-green-950/20
          ">

            <div className="text-4xl">
              🔔
            </div>

            <p className="
              text-green-400
              font-black
              text-xl
              mt-3
            ">
              Your Order Is Ready!
            </p>

            <p className="
              text-[#c8aeb4]
              mt-2
            ">
              Please collect your order.
            </p>

          </div>

        )}


        {/* TRACK ORDER */}

        <button
          onClick={trackOrder}
          className="
            mt-7
            w-full
            bg-gradient-to-r
            from-red-700 to-red-600
            hover:from-red-600 hover:to-red-500
            border border-red-400/20
            text-white
            px-8 py-4
            rounded-xl
            font-black
            text-lg
            shadow-lg shadow-red-950/40
            transition-all
            active:scale-[0.98]
          "
        >
          📍 Track My Order
        </button>


        {/* BACK HOME */}

        <button
          onClick={() => navigate("/")}
          className="
            mt-4
            w-full
            bg-[#451421]
            hover:bg-[#5a1a2b]
            border border-[#713044]
            text-[#fff3e5]
            px-8 py-4
            rounded-xl
            font-bold
            transition
          "
        >
          Back to Home
        </button>


        <p className="
          text-center
          text-[#a98b94]
          text-xs
          mt-6
        ">
          Thank you for choosing Reddy's Kitchen.
        </p>

      </div>

    </div>

  );

}


export default OrderSuccessPage;
