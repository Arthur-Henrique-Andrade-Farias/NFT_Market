import { Link } from '@tanstack/react-router'

/** Trilha do layout: "Início / Mercado / …". */
export function Breadcrumb({ current }: { current?: string }) {
  return (
    <nav aria-label="Trilha" className="mb-4 text-[15px] font-bold tracking-wide">
      <Link to="/" className="underline-offset-4 hover:underline">
        Início
      </Link>
      {' / '}
      <Link to="/" hash="catalogo" className="underline-offset-4 hover:underline">
        Mercado
      </Link>
      {current ? (
        <>
          {' / '}
          <span aria-current="page">{current}</span>
        </>
      ) : null}
    </nav>
  )
}
