import { useState, type FormEvent, type InputHTMLAttributes } from 'react'
import { newCloudUrl, TITLE_MAX } from './cloud.ts'
import { GitHub } from './icons.tsx'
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

export function NewCloudSheet({ taken, onClose }: { taken: string[]; onClose: () => void }) {
  const [title, setTitle] = useState('')
  const [url, setUrl] = useState('')
  const [name, setName] = useState('')
  const length = [...title].length

  const submit = (e: FormEvent) => {
    e.preventDefault()
    open(newCloudUrl(title.trim(), { title: name.trim(), url: url.trim() }, taken), '_blank', 'noopener')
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
            onChange={(e) => setTitle([...e.target.value].slice(0, TITLE_MAX).join(''))}
          />
          <Field label="Source link" type="url" inputMode="url" placeholder="https://" pattern="https://.+" value={url} onChange={(e) => setUrl(e.target.value)} />
          <Field label="Source name" maxLength={120} pattern=".*\S.*" value={name} onChange={(e) => setName(e.target.value)} />
        </div>
        <button type="submit" className="mt-4 flex h-13 w-full items-center justify-center gap-2.5 rounded-2xl bg-white text-base font-semibold text-black active:scale-[0.98]">
          <GitHub /> Open pull request
        </button>
      </form>
    </Sheet>
  )
}
