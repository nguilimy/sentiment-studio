import { motion } from "framer-motion";
import { Frown, Meh, Smile } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SentimentLabel } from "@/types/sentiment";

export function BrainLogoMark({ className }: { className?: string }) {
  return (
    <div
      className={cn(
        "relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-violet-400/40 bg-gradient-to-br from-violet-600/35 via-indigo-600/25 to-blue-500/20 shadow-[0_0_24px_-4px_rgba(139,92,246,0.9)]",
        className
      )}
    >
      <svg viewBox="0 0 32 32" className="h-6 w-6" fill="none" aria-hidden="true">
        <defs>
          <linearGradient id="logoBrainGrad" x1="0" y1="0" x2="32" y2="32" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#c084fc" />
            <stop offset="55%" stopColor="#818cf8" />
            <stop offset="100%" stopColor="#38bdf8" />
          </linearGradient>
        </defs>
        <path
          d="M12.5 7.5C9.8 7.5 8 9.6 8 12c-1.8.8-3 2.5-3 4.5 0 2.5 1.8 4.4 4.2 4.8.7 2.2 2.7 3.7 5.1 3.7 1.1 0 1.7-.6 1.7-1.5V9c0-1-1.2-1.5-3.5-1.5Z"
          stroke="url(#logoBrainGrad)"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
        <path
          d="M19.5 7.5c2.7 0 4.5 2.1 4.5 4.5 1.8.8 3 2.5 3 4.5 0 2.5-1.8 4.4-4.2 4.8-.7 2.2-2.7 3.7-5.1 3.7-1.1 0-1.7-.6-1.7-1.5V9c0-1 1.2-1.5 3.5-1.5Z"
          stroke="url(#logoBrainGrad)"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
        <circle cx="12" cy="13" r="1.2" fill="#e879f9" />
        <circle cx="20" cy="13" r="1.2" fill="#38bdf8" />
        <circle cx="16" cy="18" r="1.2" fill="#c084fc" />
        <path d="M12 13L16 18L20 13" stroke="url(#logoBrainGrad)" strokeWidth="1" opacity="0.8" />
      </svg>
    </div>
  );
}

export function NeonBrainVisual() {
  const nodes = [
    { x: 112, y: 88, r: 3.2, c: "#e879f9" },
    { x: 145, y: 66, r: 3.5, c: "#c084fc" },
    { x: 185, y: 62, r: 3.8, c: "#818cf8" },
    { x: 222, y: 84, r: 3.5, c: "#38bdf8" },
    { x: 238, y: 122, r: 3.2, c: "#22d3ee" },
    { x: 215, y: 152, r: 3.2, c: "#38bdf8" },
    { x: 175, y: 146, r: 3.8, c: "#a78bfa" },
    { x: 138, y: 140, r: 3.5, c: "#c084fc" },
    { x: 102, y: 126, r: 3.2, c: "#e879f9" },
    { x: 162, y: 102, r: 4.2, c: "#f0abfc" },
    { x: 196, y: 108, r: 3.8, c: "#60a5fa" },
    { x: 132, y: 108, r: 3, c: "#d8b4fe" },
    { x: 182, y: 188, r: 3, c: "#38bdf8" },
    { x: 184, y: 216, r: 2.8, c: "#818cf8" },
  ];

  const edges: [number, number][] = [
    [0, 1], [1, 2], [2, 3], [3, 4], [4, 5], [5, 6], [6, 7], [7, 8], [8, 0],
    [0, 11], [11, 1], [11, 9], [1, 9], [9, 2], [9, 10], [2, 10], [10, 3],
    [10, 4], [10, 5], [10, 6], [9, 6], [9, 7], [11, 7], [11, 8],
    [6, 12], [5, 12], [12, 13],
  ];

  return (
    <div className="relative flex h-[280px] w-[320px] sm:h-[300px] sm:w-[360px] items-center justify-center select-none pointer-events-none">
      {/* Multi-layer electric neon aura */}
      <div className="absolute inset-4 rounded-full bg-gradient-to-tr from-violet-600/40 via-indigo-500/25 to-cyan-400/35 blur-3xl" />

      <svg viewBox="0 0 360 280" className="relative h-full w-full overflow-visible" aria-hidden="true">
        <defs>
          <linearGradient id="brainShell" x1="80" y1="50" x2="270" y2="210" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#d946ef" />
            <stop offset="42%" stopColor="#8b5cf6" />
            <stop offset="78%" stopColor="#3b82f6" />
            <stop offset="100%" stopColor="#22d3ee" />
          </linearGradient>
          <linearGradient id="ringGrad" x1="20" y1="180" x2="340" y2="120" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#a855f7" stopOpacity="0.85" />
            <stop offset="50%" stopColor="#6366f1" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#22d3ee" stopOpacity="0.9" />
          </linearGradient>
          <radialGradient id="coreGlow" cx="50%" cy="44%" r="42%">
            <stop offset="0%" stopColor="#a855f7" stopOpacity="0.42" />
            <stop offset="60%" stopColor="#3b82f6" stopOpacity="0.18" />
            <stop offset="100%" stopColor="#04030b" stopOpacity="0" />
          </radialGradient>
          <filter id="neonBlur" x="-40%" y="-40%" width="180%" height="180%">
            <feGaussianBlur stdDeviation="3.5" result="b" />
            <feMerge>
              <feMergeNode in="b" />
              <feMergeNode in="SourceGraphic" />
            </feMerge>
          </filter>
        </defs>

        {/* Core ambient light */}
        <circle cx="176" cy="128" r="115" fill="url(#coreGlow)" />

        {/* Orbital glowing rings */}
        <g opacity="0.85">
          <ellipse
            cx="178"
            cy="152"
            rx="142"
            ry="44"
            transform="rotate(-14 178 152)"
            fill="none"
            stroke="url(#ringGrad)"
            strokeWidth="1.6"
            filter="url(#neonBlur)"
          />
          <ellipse
            cx="178"
            cy="160"
            rx="116"
            ry="33"
            transform="rotate(-14 178 160)"
            fill="none"
            stroke="url(#ringGrad)"
            strokeWidth="1"
            strokeDasharray="6 6"
            opacity="0.7"
          />
        </g>

        {/* Base holographic platform glow */}
        <ellipse
          cx="184"
          cy="228"
          rx="62"
          ry="12"
          fill="none"
          stroke="#38bdf8"
          strokeWidth="1.5"
          opacity="0.65"
          filter="url(#neonBlur)"
        />
        <ellipse cx="184" cy="228" rx="34" ry="7" fill="none" stroke="#c084fc" strokeWidth="1" opacity="0.7" />

        {/* Outer holographic brain silhouette */}
        <g filter="url(#neonBlur)">
          <path
            d="M110 144C90 140 82 120 92 102C95 82 115 66 138 64C152 46 184 44 205 56C230 58 248 76 248 98C262 112 260 138 244 150C234 166 212 170 198 166L194 220C194 226 176 228 175 220L174 168C154 168 136 164 126 154C118 154 112 150 110 144Z"
            fill="url(#brainShell)"
            fillOpacity="0.13"
            stroke="url(#brainShell)"
            strokeWidth="2.1"
            strokeLinejoin="round"
          />
          {/* Inner cortical folds */}
          <path
            d="M108 112C122 102 140 108 150 96M136 74C144 86 160 88 172 78M194 64C188 80 202 92 218 86M228 112C212 116 208 132 222 142M128 136C148 128 160 142 176 134"
            fill="none"
            stroke="url(#brainShell)"
            strokeWidth="1.35"
            strokeLinecap="round"
            opacity="0.78"
          />
        </g>

        {/* Neural mesh edges */}
        <g>
          {edges.map(([a, b], idx) => (
            <line
              key={idx}
              x1={nodes[a].x}
              y1={nodes[a].y}
              x2={nodes[b].x}
              y2={nodes[b].y}
              stroke="url(#brainShell)"
              strokeWidth="1"
              opacity="0.58"
            />
          ))}
        </g>

        {/* Pulsing synapse nodes */}
        <g filter="url(#neonBlur)">
          {nodes.map((n, idx) => (
            <motion.circle
              key={idx}
              cx={n.x}
              cy={n.y}
              r={n.r}
              fill={n.c}
              animate={{ opacity: [0.55, 1, 0.55], r: [n.r * 0.85, n.r * 1.25, n.r * 0.85] }}
              transition={{
                duration: 2.2 + (idx % 4) * 0.45,
                repeat: Infinity,
                ease: "easeInOut",
                delay: idx * 0.12,
              }}
            />
          ))}
        </g>

        {/* Small floating translucent glass cubes */}
        <rect
          x="48"
          y="168"
          width="14"
          height="14"
          rx="3"
          transform="rotate(24 55 175)"
          fill="rgba(139,92,246,0.22)"
          stroke="rgba(196,181,253,0.65)"
          strokeWidth="1"
        />
        <rect
          x="296"
          y="64"
          width="16"
          height="16"
          rx="3"
          transform="rotate(-18 304 72)"
          fill="rgba(56,189,248,0.18)"
          stroke="rgba(125,211,252,0.6)"
          strokeWidth="1"
        />
        <rect
          x="74"
          y="46"
          width="11"
          height="11"
          rx="2.5"
          transform="rotate(16 79 51)"
          fill="rgba(168,85,247,0.2)"
          stroke="rgba(216,180,254,0.6)"
          strokeWidth="1"
        />
      </svg>
    </div>
  );
}

interface MiniSparklineProps {
  data: number[];
  color: string;
  height?: number;
  width?: number;
  fillOpacity?: number;
}

export function MiniSparkline({
  data,
  color,
  height = 38,
  width = 110,
  fillOpacity = 0.28,
}: MiniSparklineProps) {
  const safe = data.length >= 2 ? data : [0.3, 0.45, 0.38, 0.6, 0.52, 0.72];
  const min = Math.min(...safe);
  const max = Math.max(...safe);
  const span = Math.max(max - min, 1e-4);

  const pts = safe.map((v, i) => {
    const x = (i / (safe.length - 1)) * width;
    const y = height - 4 - ((v - min) / span) * (height - 10);
    return { x, y };
  });

  let linePath = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const cx = (prev.x + curr.x) / 2;
    linePath += ` C ${cx} ${prev.y}, ${cx} ${curr.y}, ${curr.x} ${curr.y}`;
  }
  const areaPath = `${linePath} L ${width} ${height} L 0 ${height} Z`;
  const gradId = `spark-${color.replace(/[^a-zA-Z0-9]/g, "")}-${width}-${height}`;

  return (
    <svg
      width={width}
      height={height}
      viewBox={`0 0 ${width} ${height}`}
      className="overflow-visible shrink-0"
      aria-hidden="true"
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity={fillOpacity} />
          <stop offset="100%" stopColor={color} stopOpacity={0} />
        </linearGradient>
      </defs>
      <path d={areaPath} fill={`url(#${gradId})`} />
      <path
        d={linePath}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        style={{ filter: `drop-shadow(0 0 6px ${color})` }}
      />
    </svg>
  );
}

interface RadialConfidenceGaugeProps {
  value: number;
  sentiment: SentimentLabel;
  size?: number;
}

export function RadialConfidenceGauge({
  value,
  sentiment,
  size = 96,
}: RadialConfidenceGaugeProps) {
  const stroke = 8;
  const r = (size - stroke) / 2;
  const circ = 2 * Math.PI * r;
  const clamped = Math.max(0, Math.min(100, value));
  const offset = circ - (clamped / 100) * circ;

  const color =
    sentiment === "Positive"
      ? "#10f4a0"
      : sentiment === "Neutral"
        ? "#fbbf24"
        : "#f43f5e";

  return (
    <div
      className="relative inline-flex items-center justify-center shrink-0"
      style={{ width: size, height: size }}
    >
      <svg width={size} height={size} className="-rotate-90">
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke="rgba(148,163,184,0.16)"
          strokeWidth={stroke}
        />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={stroke}
          strokeLinecap="round"
          strokeDasharray={circ}
          strokeDashoffset={offset}
          style={{
            transition: "stroke-dashoffset 0.7s cubic-bezier(0.22,1,0.36,1)",
            filter: `drop-shadow(0 0 8px ${color})`,
          }}
        />
      </svg>
      <span className="absolute font-display text-lg font-bold tabular-nums text-foreground">
        {clamped.toFixed(1)}%
      </span>
    </div>
  );
}

export function SentimentFaceOrb({
  sentiment,
  size = "lg",
}: {
  sentiment: SentimentLabel;
  size?: "sm" | "lg";
}) {
  const isLg = size === "lg";
  const Icon = sentiment === "Positive" ? Smile : sentiment === "Neutral" ? Meh : Frown;
  const styles =
    sentiment === "Positive"
      ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-300 neon-glow-emerald"
      : sentiment === "Neutral"
        ? "border-amber-400/50 bg-amber-500/15 text-amber-300 neon-glow-amber"
        : "border-rose-400/50 bg-rose-500/15 text-rose-300 neon-glow-rose";

  return (
    <div
      className={cn(
        "flex items-center justify-center rounded-full border-2 shrink-0",
        isLg ? "h-16 w-16" : "h-10 w-10",
        styles
      )}
    >
      <Icon className={isLg ? "h-9 w-9" : "h-5 w-5"} strokeWidth={1.8} />
    </div>
  );
}
