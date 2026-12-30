import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HashRouter } from 'react-router-dom'
import App from './App'
import { ToastProvider } from './components/ToastProvider'
import { LangProvider } from './lib/LangProvider'
import './index.css'

createRoot(document.getElementById('root')!).render(<StrictMode><LangProvider><ToastProvider><HashRouter><App /></HashRouter></ToastProvider></LangProvider></StrictMode>)
