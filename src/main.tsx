import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { finishSignIn } from './api.ts'
import { App } from './App.tsx'
import './index.css'

// Reads the address once, before React renders (and re-renders) anything.
const pending = finishSignIn()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App pending={pending} />
  </StrictMode>,
)
