import { SORTS, type Sort } from './find.ts'
import { Plus, Search, SortIcon } from './icons.tsx'

export const pill = 'glass frost flex h-11 items-center gap-2.5 rounded-full px-4.5 text-[15px] font-medium hover:border-white/40'
const quiet = 'relative flex h-11 items-center rounded-full text-white/60 hover:text-white has-focus-visible:text-white'

type Props = {
  query: string
  onQuery: (query: string) => void
  nothingFound: boolean
  sort: Sort
  canRank: boolean
  onSort: (sort: Sort) => void
  onNew: () => void
}

export function Toolbar({ query, onQuery, nothingFound, sort, canRank, onSort, onNew }: Props) {
  const sorts = (Object.keys(SORTS) as Sort[]).filter((key) => canRank || key === 'new' || key === 'old')
  return (
    <div className="absolute inset-x-0 bottom-[max(1.25rem,env(safe-area-inset-bottom))] mx-auto flex w-fit flex-col items-center gap-3">
      <p role="status" className="text-[15px] text-white/75">{nothingFound && 'No clouds found'}</p>
      <div className="flex items-center gap-1.5">
        {/* Just an icon until it's focused or holds a search. */}
        <label
          title="Search"
          className={`${quiet} w-11 cursor-pointer gap-2 overflow-hidden px-3 transition-[width,background-color] duration-200 focus-within:w-40 focus-within:bg-white/10 motion-reduce:transition-none md:focus-within:w-56 ${query ? 'w-40 bg-white/10 md:w-56' : ''}`}
        >
          <Search />
          <input
            type="search"
            aria-label="Search clouds"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onQuery('')
              if (e.key === 'Escape' || e.key === 'Enter') e.currentTarget.blur()
            }}
            className="w-full min-w-0 appearance-none bg-transparent text-base text-white outline-none"
          />
        </label>
        <button type="button" className={pill} onClick={onNew}>
          <Plus /> New cloud
        </button>
        <label title={`Sort: ${SORTS[sort]}`} className={`${quiet} w-11 justify-center`}>
          <SortIcon />
          {/* The system's own menu, laid invisibly over the icon. */}
          <select
            aria-label="Sort clouds"
            value={sort}
            onChange={(e) => onSort(e.target.value as Sort)}
            className="absolute inset-0 cursor-pointer appearance-none rounded-full text-base opacity-0"
          >
            {sorts.map((key) => (
              <option key={key} value={key}>{SORTS[key]}</option>
            ))}
          </select>
        </label>
      </div>
    </div>
  )
}
