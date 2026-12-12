/**
 * The "sticker book" ribbon. Hollow (ink outline, no fill) when off; filled and cycling
 * through the 7 rainbow colors (see `rainbow-flash` in index.css) when on — the same
 * stroke style as the tab-bar icons, so it reads as part of the same icon set.
 */
export function StickerIcon({
  on,
  size = 20,
  className = '',
}: {
  on: boolean
  size?: number
  className?: string
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill={on ? '#ff3b30' : 'none'}
      stroke={on ? '#ff3b30' : 'currentColor'}
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={`${on ? 'sticker-flash animate-[rainbow-flash_7s_linear_infinite]' : 'text-ink'} ${className}`}
    >
      <circle cx="12" cy="8" r="6" />
      <path d="M15.477 12.89 17 22l-5-3-5 3 1.523-9.11" />
    </svg>
  )
}
