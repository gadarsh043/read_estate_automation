import { Navigate, Route, Routes } from 'react-router-dom'
import Dashboard from './pages/Dashboard'
import NewListing from './pages/NewListing'
import ListingView from './pages/ListingView'

function App() {
  return (
    <div className="min-h-screen bg-[var(--color-background)] text-[var(--color-text)]">
      <Routes>
        <Route path="/" element={<Dashboard />} />
        <Route path="/new" element={<NewListing />} />
        <Route path="/listing/:id" element={<ListingView />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </div>
  )
}

export default App
