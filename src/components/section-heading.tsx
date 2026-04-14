type SectionHeadingProps = {
  eyebrow: string;
  title: string;
  description: string;
};

export function SectionHeading({
  eyebrow,
  title,
  description,
}: SectionHeadingProps) {
  return (
    <div className="max-w-3xl">
      <span className="eyebrow">{eyebrow}</span>
      <h2 className="font-display mt-5 text-4xl leading-tight tracking-[-0.03em] text-balance sm:text-5xl">
        {title}
      </h2>
      <p className="mt-4 text-base leading-8 text-[color:var(--muted)] sm:text-lg">
        {description}
      </p>
    </div>
  );
}
