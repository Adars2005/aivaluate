import Link from "next/link";

export function LogoMark({
  size = "md",
  className = "",
}: {
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const box = size === "sm" ? "h-8 w-8 rounded-[10px]" : size === "lg" ? "h-12 w-12 rounded-2xl" : "h-10 w-10 rounded-xl";
  const text = size === "sm" ? "text-[11px]" : size === "lg" ? "text-[17px]" : "text-sm";

  return (
    <span
      className={`brand-gradient glow-orange inline-flex shrink-0 items-center justify-center font-black tracking-[-0.08em] text-white ${box} ${className}`}
      aria-hidden="true"
    >
      <span className={text}>ai</span>
    </span>
  );
}

export function BrandLockup({
  subtitle,
  size = "md",
  light = false,
  className = "",
}: {
  subtitle?: string;
  size?: "sm" | "md" | "lg";
  light?: boolean;
  className?: string;
}) {
  return (
    <Link href="/" className={`inline-flex items-center gap-2.5 ${className}`}>
      <LogoMark size={size} />
      <span className="min-w-0">
        <span
          className={`block text-lg font-extrabold leading-none tracking-[-0.04em] ${
            light ? "text-white" : "text-aivaluate-charcoal"
          }`}
        >
          aivaluate
        </span>
        {subtitle && (
          <span
            className={`mt-1 block text-[10px] font-semibold uppercase tracking-[0.16em] ${
              light ? "text-white/45" : "text-gray-400"
            }`}
          >
            {subtitle}
          </span>
        )}
      </span>
    </Link>
  );
}
