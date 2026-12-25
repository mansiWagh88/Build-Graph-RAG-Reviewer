import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import AuthGate from './AuthGate.jsx'

const apiUrl = import.meta.env.VITE_API_URL
  || 'https://build-graph-rag-reviewer.onrender.com'

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <AuthGate apiUrl={apiUrl}>
      <App />
    </AuthGate>
  </StrictMode>,
)