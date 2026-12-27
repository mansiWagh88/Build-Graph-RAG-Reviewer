import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import AuthGate from './AuthGate.jsx'
import History from './History.jsx'
import MultiLanguage from './MultiLanguage.jsx'
import Landing from './Landing.jsx'
import Network from './Network.jsx'

const apiUrl = import.meta.env.VITE_API_URL
  || 'https://build-graph-rag-reviewer.onrender.com'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <Network />
    <Landing apiUrl={apiUrl}>
      <AuthGate apiUrl={apiUrl}>
        <History apiUrl={apiUrl} />
        <MultiLanguage apiUrl={apiUrl} />
        <App />
      </AuthGate>
    </Landing>
  </StrictMode>,
)