import { SORTS, type Sort } from './find.ts'
import { Bubbles, Cards, Plus, Search, SortIcon } from './icons.tsx'

export const pill = 'glass frost flex h-11 items-center shrink-0 gap-2.5 rounded-full px-4.5 text-[15px] font-medium whitespace-nowrap hover:border-white/40'
const quiet = 'relative flex h-11 items-center rounded-full text-white/60 hover:text-white has-focus-visible:text-white'

export type View = 'orbit' | 'list'

type Props = {
  view: View
  onView: (view: View) => void
  query: string
  onQuery: (query: string) => void
  nothingFound: boolean
  sort: Sort
  canRank: boolean
  onSort: (sort: Sort) => void
  onNew: () => void
}

export function Toolbar({ view, onView, query, onQuery, nothingFound, sort, canRank, onSort, onNew }: Props) {
  const sorts = (Object.keys(SORTS) as Sort[]).filter((key) => canRank || key === 'new' || key === 'old')
  const other = view === 'list' ? { view: 'orbit', label: 'Cloud view', icon: <Bubbles /> } as const : { view: 'list', label: 'List view', icon: <Cards /> } as const
  return (
    <div className="absolute inset-x-0 bottom-[calc(max(0.5rem,env(safe-area-inset-bottom))+2.25rem)] lg:bottom-5 mx-auto flex w-fit max-w-full flex-col items-center px-3 gap-3">
      <p role="status" className="text-[15px] text-white/75">{nothingFound && 'No clouds found'}</p>
      <div className="flex max-w-full items-center gap-1.5">
        <button type="button" title={other.label} aria-label={other.label} onClick={() => onView(other.view)} className={`${quiet} w-11 shrink-0 justify-center`}>
          {other.icon}
        </button>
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
        <label title={`Sort: ${SORTS[sort]}`} className={`${quiet} w-11 shrink-0 justify-center`}>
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
