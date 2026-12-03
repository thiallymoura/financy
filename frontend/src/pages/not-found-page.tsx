import { Link } from 'react-router';

export function NotFoundPage() {
  return (
    <main className="mx-auto max-w-md px-4 py-12 sm:py-20">
      <h1 className="text-xl leading-7 font-bold">Página não encontrada</h1>
      <Link
        to="/"
        className="mt-4 inline-block rounded-sm text-primary underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
      >
        Voltar ao início
      </Link>
    </main>
  );
}
