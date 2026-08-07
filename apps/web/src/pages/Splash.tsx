import { Zap } from "lucide-react";
import { motion } from "framer-motion";

export function Splash() {
  return (
    <div className="flex h-screen w-full flex-col items-center justify-center gap-6">
      <div className="nexus-bg" aria-hidden />
      <motion.div
        initial={{ scale: 0.8, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        transition={{ type: "spring", stiffness: 260, damping: 18 }}
        className="flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-primary to-secondary shadow-glow-lg"
      >
        <Zap size={30} className="text-black" />
      </motion.div>
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.15 }}
        className="font-display text-xl font-bold tracking-wide text-white"
      >
        NEXUS <span className="text-primary">CONTROL</span>
      </motion.div>
      <div className="h-1 w-40 overflow-hidden rounded-full bg-white/10">
        <motion.div
          className="h-full bg-primary"
          initial={{ x: "-100%" }}
          animate={{ x: "100%" }}
          transition={{ repeat: Infinity, duration: 1.1, ease: "easeInOut" }}
        />
      </div>
    </div>
  );
}
