
import { useEffect, useState, type ReactNode } from "react";
import "./ChristmasTheme.css";

type ChristmasThemeProps = {
  children: ReactNode;
  variant: "menu" | "admin";
};

const THEME_END_AT = new Date(
  "2026-12-26T23:59:59+05:30"
).getTime();

export default function ChristmasTheme({
  children,
  variant,
}: ChristmasThemeProps) {
  const [active, setActive] = useState(
    Date.now() < THEME_END_AT
  );

  useEffect(() => {
    const checkExpiry = () => {
      setActive(Date.now() < THEME_END_AT);
    };

    checkExpiry();

    const timer = window.setInterval(
      checkExpiry,
      60_000
    );

    return () => window.clearInterval(timer);
  }, []);

  return (
    <div
      className={
        active
          ? `christmas-theme christmas-theme--${variant}`
          : ""
      }
    >
      {active && (
        <>
          <div
            className="christmas-theme__snow"
            aria-hidden="true"
          />

          <div className="christmas-theme__banner">
            <span>✦</span>
            <span>
              {variant === "menu"
                ? "Season's Greetings • Freshly made, joyfully served"
                : "Christmas Special • Reddy's Kitchen"}
            </span>
            <span>✦</span>
          </div>
        </>
      )}

      {children}
    </div>
  );
}
