import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.jsx'
import './index.css'
import { wakeUpServer } from '@/lib/config'

// Acorda o backend (plano gratuito dorme quando fica parado) assim que o site abre.
wakeUpServer()

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>,
)