import { Link } from '@tanstack/react-router'
import { goToCatalog } from '@/lib/catalog-scroll'

/** Trilha do layout: "Início / Mercado / …". */
export function Breadcrumb({ current }: { current?: string }) {
  return (
    <nav aria-label="Trilha" className="mb-4 text-[15px] font-bold tracking-wide">
      <Link to="/" className="underline-offset-4 hover:underline">
        Início
      </Link>
      {' / '}
      <Link to="/" onClick={goToCatalog} className="underline-offset-4 hover:underline">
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
