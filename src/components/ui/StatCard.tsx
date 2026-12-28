
import { motion } from "framer-motion";

interface Props {
  title: string;
  value: number;
  color: string;
  icon: React.ReactNode;
}

export default function StatCard({
  title,
  value,
  color,
  icon,
}: Props) {
  return (
    <motion.div
      whileHover={{ scale: 1.03 }}
      className="
        bg-[#35101a]
        rounded-2xl
        p-6
        border border-[#713044]
        shadow-lg shadow-black/30
        flex justify-between items-center
        min-h-[120px]
        transition-colors duration-200
      "
    >
      <div>
        <p className="text-[#c8aeb4] font-medium">
          {title}
        </p>

        <h1 className="text-4xl font-bold mt-3 text-[#fff3e5]">
          {value}
        </h1>
      </div>

      <div
        className={`${color} w-14 h-14 rounded-xl flex items-center justify-center shadow-inner`}
      >
        {icon}
      </div>
    </motion.div>
  );
}
