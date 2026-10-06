import type { RecommendedBook } from '../../types/book'

/** A compact cover for the horizontal Discover scroller, titled by an overlay like the queue tiles. */
export function RecCard({ book, onClick }: { book: RecommendedBook; onClick: () => void }) {
  return (
    <button onClick={onClick} className="w-[7.2rem] shrink-0 snap-start text-left sm:w-[8.4rem]">
      <div className="relative aspect-[2/3] w-full overflow-hidden rounded-md bg-hairline shadow-sm transition-transform active:scale-[0.98]">
        {book.coverUrl && (
          <img src={book.coverUrl} alt="" loading="lazy" className="h-full w-full object-cover" />
        )}
        <span className="pointer-events-none absolute inset-x-0 bottom-0 flex h-1/5 items-center bg-black/70 px-1.5">
          <span className="line-clamp-2 text-[10px] font-semibold leading-tight text-white">
            {book.title}
          </span>
        </span>
      </div>
      <p className="mt-1 text-center text-[11px] leading-tight text-muted">⭐ {book.score}% Match</p>
      <p className="text-center text-[11px] leading-tight text-muted">
        {book.pageCount ? `${book.pageCount} pages` : '— pages'}
      </p>
    </button>
  )
}
