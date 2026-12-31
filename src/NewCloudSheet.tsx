import { useState, type FormEvent, type InputHTMLAttributes } from 'react'
import { newCloudUrl, TITLE_MAX, type Cloud } from './cloud.ts'
import { similar } from './find.ts'
import { GitHub, Plus } from './icons.tsx'
import { Sheet } from './Sheet.tsx'

function Field({ label, hint, ...input }: { label: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="block px-4 py-2.5">
      <span className="flex justify-between text-[13px] text-white/55">
        {label}
        {hint && <span className="tabular-nums">{hint}</span>}
      </span>
      {/* 16px text stops iOS zooming in on focus. */}
      <input {...input} required className="mt-0.5 w-full bg-transparent text-base text-white outline-none" />
    </label>
  )
}

type Props = { clouds: Cloud[]; reporter?: string; startWith: string; onOpen: (slug: string) => void; onClose: () => void }

const clip = (title: string) => [...title].slice(0, TITLE_MAX).join('')

export function NewCloudSheet({ clouds, reporter, startWith, onOpen, onClose }: Props) {
  const [title, setTitle] = useState(clip(startWith))
  const [url, setUrl] = useState('')
  const [name, setName] = useState('')
  const length = [...title].length
  const matches = similar(title, [url], clouds).slice(0, 2)

  const submit = (e: FormEvent) => {
    e.preventDefault()
    open(newCloudUrl(title.trim(), { title: name.trim(), url: url.trim() }, clouds.map((cloud) => cloud.slug), reporter), '_blank', 'noopener')
    onClose()
  }

  return (
    <Sheet label="New cloud" onClose={onClose}>
      <h2 className="text-[22px] leading-tight font-semibold">New cloud</h2>
      <form onSubmit={submit}>
        <div className="mt-5 divide-y divide-white/10 rounded-2xl bg-white/8 [&>label]:rounded-2xl [&>label:focus-within]:bg-white/8">
          <Field
            label="Title"
            hint={`${length}/${TITLE_MAX}`}
            value={title}
            pattern=".*\S.*"
            onChange={(e) => setTitle(clip(e.target.value))}
          />
          <Field label="Source link" type="url" inputMode="url" placeholder="https://" pattern="https://.+" value={url} onChange={(e) => setUrl(e.target.value)} />
          <Field label="Source name" maxLength={120} pattern=".*\S.*" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        {matches.length > 0 && (
          <div className="mt-4">
            <p className="px-4 text-[13px] text-white/55">Already here?</p>
            <ul className="mt-1.5 divide-y divide-white/10 overflow-hidden rounded-2xl bg-white/8">
              {matches.map((cloud) => (
                <li key={cloud.slug}>
                  <button type="button" onClick={() => onOpen(cloud.slug)} className="flex min-h-12 w-full items-center justify-between px-4 text-left text-[15px] hover:bg-white/8">
                    {cloud.title}
                    <span className="text-claude"><Plus /></span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        )}
        <button type="submit" className="mt-4 flex h-13 w-full items-center justify-center gap-2.5 rounded-2xl bg-white text-base font-semibold text-black active:scale-[0.98]">
          <GitHub /> Open pull request
        </button>
      </form>
    </Sheet>
  )
}
