import type { CartonDrawing, FaqIcon } from "@/lib/cartonScene";
import { CARTON_MOMENTS } from "@/lib/cartonArt";

/** The drawings Margot made as lines rather than pencil. */
const LINES = {
  pool: ["M22 74 H140 L156 108 H6 Z", "M28 80 H134 L147 102 H15 Z", "M42 90 q7-4 14 0 t14 0 t14 0", "M78 97 q7-4 14 0 t14 0", "M30 96 q6-3 12 0 t12 0", "M96 86 q6-3 12 0 t12 0", "M118 78 V54 Q118 44 128 44 Q138 44 138 54 V78", "M124 78 V56 Q124 50 128 50 Q132 50 132 56 V78", "M118 62 H138", "M118 70 H138", "M20 46 a26 6.5 0 1 0 52 0 a26 6.5 0 1 0 -52 0", "M46 52.5 V74", "M34 74 H58", "M38 74 Q46 70 54 74", "M32 38 H44 V43 Q44 47 38 47 Q32 47 32 43 Z", "M44 39 Q49 40 44 44", "M36 34 q-2-3 0-6 q2-3 0-6", "M40 34 q-2-3 0-6", "M52 41 Q58 33 66 37 Q69 41 64 42 Q58 39 54 44 Z", "M57 38 L58 41", "M61 37 L61 40", "M68 26 L66 44 H72 L70 26 Z", "M67.5 34 H70.5"],
  sunrise: ["M52 82 A28 28 0 0 1 108 82", "M62 82 A18 18 0 0 1 98 82", "M80 36 V28", "M52 46 L47 40", "M108 46 L113 40", "M36 62 L28 58", "M124 62 L132 58", "M66 40 L63 33", "M94 40 L97 33", "M10 84 H150", "M10 98 Q40 80 74 96 T150 92", "M26 108 Q60 98 96 108 T150 106"],
  gift: ["M52 66 V106 H108 V66", "M47 52 H113 V66 H47 Z", "M76 52 V106", "M84 52 V106", "M80 52 C62 28 48 44 80 52", "M80 52 C98 28 112 44 80 52", "M80 52 L74 60", "M80 52 L86 60", "M14 112 H146"],
};

export function MomentDrawing({ name }: { name: CartonDrawing }) {
  if (name in CARTON_MOMENTS) return <img src={CARTON_MOMENTS[name as keyof typeof CARTON_MOMENTS]} alt="" loading="lazy" />;
  return (
    <svg viewBox="0 0 160 130" aria-hidden="true" preserveAspectRatio="xMidYMax meet">
      {LINES[name as keyof typeof LINES].map((d) => (
        <path key={d} d={d} />
      ))}
    </svg>
  );
}

const FAQ: Record<FaqIcon, React.ReactNode> = {
  people: (
    <>
      <circle cx="20" cy="9" r="4.6" />
      <path d="M11.5 25c0-5 3.8-8.5 8.5-8.5s8.5 3.5 8.5 8.5" />
      <circle cx="8" cy="12" r="3.4" />
      <path d="M2 24.5c0-3.8 2.4-6.4 6-6.4" />
      <circle cx="32" cy="12" r="3.4" />
      <path d="M38 24.5c0-3.8-2.4-6.4-6-6.4" />
    </>
  ),
  gift: (
    <>
      <rect x="7" y="12" width="26" height="15" rx="1.2" />
      <rect x="5" y="8.5" width="30" height="5" rx="1" />
      <path d="M20 8.5V27M20 8.5c-2.5-5-8-5.5-8-2.2 0 2.6 5 2.2 8 2.2zM20 8.5c2.5-5 8-5.5 8-2.2 0 2.6-5 2.2-8 2.2z" />
    </>
  ),
  mail: (
    <>
      <rect x="5" y="7" width="30" height="19" rx="1.6" />
      <path d="M5.5 8.5 20 19 34.5 8.5" />
    </>
  ),
  car: (
    <>
      <path d="M4 21v-4.5c0-1.4.9-2.6 2.2-3L12 11.5l3.2-4c.5-.6 1.2-1 2-1h6.6c.8 0 1.6.4 2.1 1l3.2 4 4.6 1.4c1.3.4 2.1 1.6 2.1 3V21" />
      <path d="M4 21h5M15 21h10M31 21h5" />
      <circle cx="12" cy="21.5" r="3.2" />
      <circle cx="28" cy="21.5" r="3.2" />
      <path d="M12 11.5h16M19 7v4.5" />
    </>
  ),
  bed: (
    <>
      <path d="M4 22V9M4 17h32v5M36 17v-3.5c0-1.8-1.5-3.3-3.3-3.3H17.5c-.8 0-1.5.7-1.5 1.5V17" />
      <rect x="7" y="12" width="8" height="5" rx="2" />
      <path d="M4 22h32M7 22v3M33 22v3" />
    </>
  ),
  question: (
    <>
      <circle cx="20" cy="15" r="11" />
      <path d="M16.6 12.2c0-1.9 1.5-3.2 3.4-3.2s3.4 1.2 3.4 3c0 2.4-3.4 2.6-3.4 5M20 20.6v.4" />
    </>
  ),
};

export const LineIcon = ({ name }: { name: FaqIcon }) => (
  <svg className="fq-ic" viewBox="0 0 40 30" aria-hidden="true">
    {FAQ[name]}
  </svg>
);
