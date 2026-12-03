const dimensions = { full: [134, 32], icon: [40, 40] } as const;

type BrandLogoProps = {
  variant: keyof typeof dimensions;
  src: string;
  decorative?: boolean;
  className?: string;
};

export function BrandLogo({
  variant,
  src,
  decorative = false,
  className,
}: BrandLogoProps) {
  const [width, height] = dimensions[variant];

  return (
    <img
      src={src}
      alt={decorative ? '' : 'Financy'}
      width={width}
      height={height}
      className={className}
    />
  );
}
