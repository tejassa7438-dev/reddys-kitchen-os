
import { useNavigate } from "react-router-dom";
import { restaurant } from "../../constants/restaurant";
import { useTable } from "../../hooks/useTable";

function WelcomePage() {

  const navigate = useNavigate();

  const table = useTable();

  return (

    <div className="
      min-h-screen
      bg-[#250910]
      text-[#fff3e5]
      flex flex-col
      justify-center
      items-center
      px-5 py-10
      relative
      overflow-hidden
    ">

      {/* BACKGROUND DECORATION */}

      <div className="
        absolute
        -top-32 -right-32
        w-96 h-96
        rounded-full
        bg-red-600/10
        blur-3xl
        pointer-events-none
      " />

      <div className="
        absolute
        -bottom-32 -left-32
        w-96 h-96
        rounded-full
        bg-amber-500/10
        blur-3xl
        pointer-events-none
      " />


      {/* MAIN CONTENT */}

      <div className="
        relative
        w-full
        max-w-md
        text-center
      ">

        {/* BRAND */}

        <div className="
          flex items-center
          justify-center
          gap-3
          mb-5
        ">

          <span className="
            h-px w-10
            bg-gradient-to-r
            from-transparent
            to-amber-400
          " />

          <span className="
            text-amber-300
            text-xs
            tracking-[0.3em]
            uppercase
            font-bold
          ">
            Welcome to
          </span>

          <span className="
            h-px w-10
            bg-gradient-to-l
            from-transparent
            to-amber-400
          " />

        </div>


        <h1 className="
          text-4xl sm:text-5xl
          font-black
          tracking-tight
          text-transparent
          bg-clip-text
          bg-gradient-to-b
          from-red-100
          via-red-300
          to-red-500
          drop-shadow-lg
        ">
          {restaurant.name}
        </h1>


        <div className="
          flex items-center
          justify-center
          gap-2
          mt-4
        ">

          <span className="text-amber-400">
            ✦
          </span>

          <p className="
            text-amber-200
            text-base sm:text-lg
            font-semibold
          ">
            {restaurant.slogan}
          </p>

          <span className="text-amber-400">
            ✦
          </span>

        </div>


        {/* DECORATIVE DIVIDER */}

        <div className="
          h-1 w-24
          mx-auto
          mt-6
          rounded-full
          bg-gradient-to-r
          from-transparent
          via-amber-400
          to-transparent
        " />


        {/* TABLE CARD */}

        <div className="
          mt-12
          bg-gradient-to-br
          from-[#451421]
          to-[#35101a]
          border border-[#713044]
          rounded-3xl
          p-7 sm:p-9
          shadow-2xl shadow-black/40
        ">

          <div className="
            mx-auto
            w-16 h-16
            rounded-2xl
            bg-[#650d1c]
            border border-amber-400/30
            flex items-center
            justify-center
            text-3xl
          ">
            🍽️
          </div>


          <p className="
            text-[#c8aeb4]
            mt-6
            text-sm
            font-medium
          ">
            You are ordering for
          </p>


          <h2 className="
            text-4xl sm:text-5xl
            font-black
            mt-2
            text-[#fff3e5]
          ">
            TABLE {table}
          </h2>


          <div className="
            h-px
            bg-[#713044]
            my-7
          " />


          <button
            onClick={() =>
              navigate(`/menu?table=${table}`)
            }
            className="
              w-full
              bg-gradient-to-r
              from-red-700
              to-red-600
              hover:from-red-600
              hover:to-red-500
              border border-red-400/20
              rounded-xl
              py-4
              px-5
              text-lg
              font-black
              text-white
              shadow-lg
              shadow-red-950/40
              transition-all
              active:scale-[0.98]
            "
          >
            🍽 Browse Menu
          </button>


          <p className="
            text-[#a98b94]
            text-xs
            mt-5
          ">
            Fresh • Hygienic • Delicious
          </p>

        </div>


        {/* FOOTER */}

        <p className="
          relative
          text-[#a98b94]
          text-xs
          mt-9
          tracking-wide
        ">
          Made with care at {restaurant.name}
        </p>

      </div>

    </div>

  );

}

export default WelcomePage;
