import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import AuthGate from './cloud/Auth'
import { initDb } from './data/db'
import './index.css'

const root = createRoot(document.getElementById('root')!)
initDb().then(() => {
  root.render(<React.StrictMode><AuthGate><App /></AuthGate></React.StrictMode>)
  navigator.storage?.persist?.()
}).catch(() => root.render(<p role="alert" style={{ padding: 24 }}>StudyVault could not open its database, so it has not started and nothing was changed. Close other StudyVault tabs and reload.</p>))

// Saves the app files so that it opens without internet (production build only).
if (import.meta.env.PROD && 'serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js')
