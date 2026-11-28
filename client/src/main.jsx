
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import '@fullcalendar/react/skeleton.css'
import App from './App.jsx'
import './styles/app.css'
import { seedIfEmpty } from './db/seed'

async function initializeApp() {
  await seedIfEmpty()

  createRoot(document.getElementById('root')).render(
    <StrictMode>
      <App />
    </StrictMode>
  )
}

initializeApp()
