import type { ButtonHTMLAttributes, ReactNode } from "react";

type Variant = "primary" | "outline" | "ghost" | "danger";
type Size = "sm" | "md";

interface Props extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  icon?: ReactNode;
}

const base =
  "inline-flex items-center justify-center gap-1.5 rounded-control font-medium " +
  "transition-colors disabled:opacity-45 disabled:pointer-events-none select-none";

const variants: Record<Variant, string> = {
  primary: "bg-accent-deep text-ink hover:bg-accent-hover",
  outline:
    "border border-border text-ink-2 hover:bg-raised hover:text-ink",
  ghost: "text-ink-3 hover:bg-raised hover:text-ink-2",
  danger:
    "border border-critical/40 text-critical hover:bg-critical/10",
};

const sizes: Record<Size, string> = {
  sm: "h-7 px-2.5 text-xs",
  md: "h-8 px-3.5 text-[13px]",
};

export function Button({
  variant = "outline",
  size = "md",
  icon,
  children,
  className = "",
  ...rest
}: Props) {
  return (
    <button
      type="button"
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
      {...rest}
    >
      {icon}
      {children}
    </button>
  );
}
