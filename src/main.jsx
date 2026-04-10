import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { Toaster } from 'react-hot-toast'
import App from './App'
import './index.css'

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 3500,
          style: {
            borderRadius: '16px',
            background: '#1a365d',
            color: '#ffffff',
          },
          success: {
            style: {
              background: '#38a169',
            },
          },
          error: {
            style: {
              background: '#e53e3e',
            },
          },
        }}
      />
    </BrowserRouter>
  </React.StrictMode>
)
