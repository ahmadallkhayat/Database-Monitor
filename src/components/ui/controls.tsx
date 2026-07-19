import type {
  InputHTMLAttributes,
  ReactNode,
  SelectHTMLAttributes,
} from "react";

/** Form field wrapper: label above control. */
export function Field({
  label,
  children,
  className = "",
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <label className={`block ${className}`}>
      <span className="mb-1.5 block text-xs font-medium text-ink-3">
        {label}
      </span>
      {children}
    </label>
  );
}

const controlBase =
  "w-full rounded-control border border-border bg-inset px-2.5 text-[13px] " +
  "text-ink placeholder:text-ink-3/70 transition-colors " +
  "focus:border-accent focus:outline-none h-8";

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  const { className = "", ...rest } = props;
  return <input className={`${controlBase} ${className}`} {...rest} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  const { className = "", children, ...rest } = props;
  return (
    <select className={`${controlBase} appearance-none ${className}`} {...rest}>
      {children}
    </select>
  );
}

/** Segmented control — exclusive choice rendered as a joined button row. */
export function Segmented<T extends string>({
  value,
  options,
  onChange,
  size = "md",
}: {
  value: T;
  options: Array<{ value: T; label: string }>;
  onChange: (v: T) => void;
  size?: "sm" | "md";
}) {
  const h = size === "sm" ? "h-7 text-xs" : "h-8 text-[13px]";
  return (
    <div className="inline-flex rounded-control border border-border bg-inset p-0.5">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(o.value)}
          className={`${h} rounded-[5px] px-3 font-medium transition-colors ${
            o.value === value
              ? "bg-raised text-ink"
              : "text-ink-3 hover:text-ink-2"
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}
