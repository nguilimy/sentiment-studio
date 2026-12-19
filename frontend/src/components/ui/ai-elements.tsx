import React, { useEffect, useState } from "react";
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
    const from = 0;

    let rafId = 0;
    const step = (ts: number) => {
      if (startTime === null) startTime = ts;
      const progress = Math.min((ts - startTime) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      setDisplay(from + (value - from) * eased);
      if (progress < 1) {
        rafId = requestAnimationFrame(step);
      }
    };
    rafId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(rafId);
  }, [value]);

  const formatted =
    decimals > 0
      ? display.toFixed(decimals)
      : Math.round(display).toLocaleString();

  return (
    <span className="tabular-nums">
      {prefix}
      {formatted}
      {suffix}
    </span>
  );
}

export function AIProcessingIndicator({ label = "Running neural sentiment pipeline..." }: { label?: string }) {
  return (
    <div className="flex flex-col items-center justify-center gap-4 py-6">
      <div className="relative flex h-14 w-14 items-center justify-center">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 3.2, repeat: Infinity, ease: "linear" }}
          className="absolute inset-0 rounded-full border border-violet-500/40 border-t-violet-400"
        />
        <motion.div
          animate={{ rotate: -360 }}
          transition={{ duration: 4.8, repeat: Infinity, ease: "linear" }}
          className="absolute inset-1.5 rounded-full border border-indigo-500/30 border-b-cyan-400"
        />
        <Sparkles className="h-5 w-5 text-violet-400" />
      </div>
      <div className="space-y-1 text-center">
        <p className="text-sm font-medium text-foreground">{label}</p>
        <p className="text-xs text-muted-foreground">
          TF-IDF Word + Char Feature Union · Calibrated LinearSVC · NLTK VADER
        </p>
      </div>
    </div>
  );
}

export function NeuralOrb() {
  return (
    <div className="relative flex h-44 w-44 items-center justify-center select-none pointer-events-none">
      {/* Ambient aura */}
      <div className="absolute inset-0 rounded-full bg-gradient-to-tr from-violet-600/30 via-indigo-500/20 to-cyan-400/25 blur-2xl animate-pulse-slow" />

      {/* Outer orbital ring */}
      <motion.div
        animate={{ rotate: 360 }}
        transition={{ duration: 24, repeat: Infinity, ease: "linear" }}
        className="absolute inset-2 rounded-full border border-violet-400/20 border-dashed"
      />

      {/* Middle ring */}
      <motion.div
        animate={{ rotate: -360 }}
        transition={{ duration: 16, repeat: Infinity, ease: "linear" }}
        className="absolute inset-6 rounded-full border border-indigo-400/25"
      >
        <span className="absolute -top-1 left-1/2 h-2 w-2 -translate-x-1/2 rounded-full bg-cyan-400 shadow-[0_0_12px_#22d3ee]" />
      </motion.div>

      {/* Core glass sphere */}
      <div className="relative flex h-20 w-20 items-center justify-center rounded-full border border-white/15 bg-gradient-to-br from-violet-500/25 via-indigo-600/20 to-transparent backdrop-blur-xl shadow-[0_0_40px_-6px_rgba(139,92,246,0.55)]">
        <div className="flex items-end gap-1">
          {[14, 24, 18, 28, 16].map((h, idx) => (
            <motion.span
              key={idx}
              animate={{ height: [h * 0.5, h, h * 0.6] }}
              transition={{
                duration: 1.6,
                repeat: Infinity,
                repeatType: "mirror",
                delay: idx * 0.14,
                ease: "easeInOut",
              }}
              className="w-1 rounded-full bg-gradient-to-t from-violet-400 to-cyan-300"
              style={{ height: h }}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
