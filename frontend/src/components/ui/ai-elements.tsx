import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Sparkles } from "lucide-react";

interface AnimatedNumberProps {
  value: number;
  decimals?: number;
  suffix?: string;
  prefix?: string;
}

export function AnimatedNumber({
  value,
  decimals = 0,
  suffix = "",
  prefix = "",
}: AnimatedNumberProps) {
  const [display, setDisplay] = useState(0);

  useEffect(() => {
    let startTime: number | null = null;
    const duration = 650;
    let rafId = 0;

    const step = (ts: number) => {
      if (startTime === null) startTime = ts;
      const progress = Math.min((ts - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(value * eased);
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      }
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [value]);

  const formatted =
    decimals > 0 ? display.toFixed(decimals) : Math.round(display).toLocaleString();

  return (
    <span className="tabular-nums">
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}

export function AIProcessingIndicator({
  label = "Synthesizing emotional polarity...",
}: {
  label?: string;
}) {
  return (
    <div className="relative overflow-hidden rounded-2xl glass-inset p-6">
      <motion.div
        animate={{ x: ["-100%", "200%"] }}
        transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
        className="pointer-events-none absolute inset-y-0 w-1/2 bg-gradient-to-r from-transparent via-violet-500/15 to-transparent"
      />
      <div className="relative flex flex-col items-center justify-center gap-4">
        <div className="relative flex h-14 w-14 items-center justify-center">
          <motion.div
            animate={{ rotate: 360 }}
            transition={{ duration: 3, repeat: Infinity, ease: "linear" }}
            className="absolute inset-0 rounded-full border border-violet-500/40 border-t-violet-400"
          />
          <motion.div
            animate={{ rotate: -360 }}
            transition={{ duration: 4.5, repeat: Infinity, ease: "linear" }}
            className="absolute inset-1.5 rounded-full border border-cyan-500/30 border-b-cyan-400"
          />
          <Sparkles className="h-5 w-5 text-violet-400" />
        </div>
        <div className="space-y-1 text-center">
          <p className="text-sm font-medium text-foreground">{label}</p>
          <p className="text-xs text-muted-foreground">
            Word + Char TF-IDF Union · Calibrated LinearSVC · NLTK VADER
          </p>
        </div>
      </div>
    </div>
  );
}

export function NeuralOrb() {
  return (
    <div className="relative flex h-52 w-52 items-center justify-center select-none pointer-events-none">
      <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-violet-600/35 via-indigo-500/25 to-cyan-400/30 blur-3xl animate-drift-slow" />

      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 28, repeat: Infinity, ease: "linear" }}
        className="absolute inset-2 rounded-full border border-violet-400/25 border-dashed"
      />

      <motion.div
        animate={{ rotate: -360 }}
        transition={{ duration: 18, repeat: Infinity, ease: "linear" }}
        className="absolute inset-7 rounded-full border border-indigo-400/30"
      >
        <span className="absolute -top-1 left-1/2 h-2.5 w-2.5 -translate-x-1/2 rounded-full bg-cyan-400 shadow-[0_0_14px_#22d3ee]" />
        <span className="absolute -bottom-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-violet-400 shadow-[0_0_12px_#a78bfa]" />
      </motion.div>

      <div className="relative flex h-24 w-24 items-center justify-center rounded-full border border-white/20 bg-gradient-to-br from-violet-500/30 via-indigo-500/20 to-white/5 backdrop-blur-2xl shadow-[inset_0_1px_1px_rgba(255,255,255,0.35),0_0_50px_-8px_rgba(139,92,246,0.65)]">
        <div className="flex items-end gap-1.5">
          {[14, 28, 20, 32, 16].map((h, idx) => (
            <motion.span
              key={idx}
              animate={{ height: [h * 0.45, h, h * 0.55] }}
              transition={{
                duration: 1.5,
                repeat: Infinity,
                repeatType: "mirror",
                delay: idx * 0.14,
                ease: "easeInOut",
              }}
              className="w-1.5 rounded-full bg-gradient-to-t from-violet-400 via-indigo-300 to-cyan-300"
              style={{ height: h }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
