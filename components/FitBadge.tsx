import type { Band } from "@/lib/palette-fit";

export const BAND_STYLE: Record<Band, string> = {
  great: "bg-[#e3e6d3] text-[#4b5230] border-[#c9cfae]",
  fine: "bg-[#f4e8c8] text-[#7a5a14] border-[#e2cf9c]",
  off: "bg-[#f3dad2] text-[#8e3a2c] border-[#e4b8ab]",
};
export const BAND_DOT: Record<Band, string> = { great: "#767444", fine: "#CC9A2C", off: "#963C32" };
export const BAND_LABEL: Record<Band, string> = { great: "Great", fine: "Fine", off: "Off" };

export function FitBadge({ band, className = "" }: { band: Band | null; className?: string }) {
  if (!band) return <span className={`text-xs text-muted ${className}`}>No colours</span>;
  return (
    <span className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-sm font-medium ${BAND_STYLE[band]} ${className}`}>
      {BAND_LABEL[band]}
    </span>
  );
}
