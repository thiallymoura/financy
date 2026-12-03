import { BrandLogo } from './brand-logo';

export function FinancyBrand({ compact = false }: { compact?: boolean }) {
  if (!import.meta.env.DEV) {
    return (
      <span className="text-card-title font-bold text-primary">Financy</span>
    );
  }

  if (!compact) {
    return <BrandLogo variant="full" src="/__financy-brand/Logo.png" />;
  }

  return (
    <>
      <BrandLogo
        variant="icon"
        src="/__financy-brand/Logo_Icon.png"
        decorative
        className="size-8 md:hidden"
      />
      <BrandLogo
        variant="full"
        src="/__financy-brand/Logo.png"
        decorative
        className="hidden h-auto w-[100px] md:block"
      />
    </>
  );
}
