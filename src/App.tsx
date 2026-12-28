import { Navigate, Route, Routes, useNavigate } from 'react-router-dom'
import { SearchBar } from './components/layout/SearchBar'
import { TabBar } from './components/layout/TabBar'
import { SignInScreen } from './components/auth/SignInScreen'
import { BookshelfPage } from './components/shelf/BookshelfPage'
import { ReadGrid } from './components/read/ReadGrid'
import { QueueList } from './components/toread/QueueList'
import { DiscoverPage } from './components/discover/DiscoverPage'
import { PublicProfilePage } from './components/profile/PublicProfilePage'
import { BottomSheet } from './components/search/BottomSheet'
import { ToastHost } from './components/search/Toast'
import { useAuth } from './hooks/useAuth'
import { firebaseConfigured } from './firebase/config'

function SetupNotice() {
  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-3 px-6 text-center">
      <h1 className="text-xl font-semibold text-ink">Connect Firebase to continue</h1>
      <p className="text-sm text-muted">
        Copy <code className="rounded bg-canvas px-1">.env.example</code> to{' '}
        <code className="rounded bg-canvas px-1">.env</code> and fill in your Firebase web app
        config and Google Books API key. See the README for setup steps.
      </p>
    </div>
  )
}

export default function App() {
  if (!firebaseConfigured) return <SetupNotice />
  return (
    <Routes>
      {/* Public profiles are viewable without signing in — this route must stay
          outside the auth gate below, which otherwise blocks every path. */}
      <Route path="/u/:username/*" element={<PublicProfilePage />} />
      <Route path="/*" element={<AuthenticatedApp />} />
    </Routes>
  )
}

function AuthenticatedApp() {
  const { user, loading } = useAuth()

  if (loading) {
    return <div className="flex min-h-screen items-center justify-center text-sm text-muted">Loading…</div>
  }

  if (!user) return <SignInScreen />

  return (
    <>
      <Routes>
        <Route
          path="/"
          element={
            <BookshelfPage
              uid={user.uid}
              displayName={user.displayName}
              photoURL={user.photoURL}
            />
          }
        />
        <Route path="/books/*" element={<BooksCategoryApp uid={user.uid} />} />
        {/* Legacy paths from before the bookshelf homepage. */}
        <Route path="/read" element={<Navigate to="/books/read" replace />} />
        <Route path="/to-read" element={<Navigate to="/books/to-read" replace />} />
        <Route path="/discover" element={<Navigate to="/books/discover" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
      <ToastHost />
    </>
  )
}

/** The original ShelfGraph reading tracker, nested under the Books category. */
function BooksCategoryApp({ uid }: { uid: string }) {
  const navigate = useNavigate()

  return (
    <div className="min-h-screen pb-16 sm:pb-0">
      <header className="sticky top-0 z-40 border-b border-hairline bg-surface/95 backdrop-blur">
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-4 py-3">
          <button
            type="button"
            onClick={() => navigate('/')}
            aria-label="Back to shelf"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-muted transition-colors hover:bg-canvas hover:text-ink"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth={2}
              strokeLinecap="round"
              strokeLinejoin="round"
              className="h-5 w-5"
              aria-hidden
            >
              <path d="M19 12H5" />
              <path d="M12 19l-7-7 7-7" />
            </svg>
          </button>
          <SearchBar uid={uid} />
        </div>
      </header>

      <TabBar />

      <main className="pt-4">
        <Routes>
          <Route index element={<Navigate to="read" replace />} />
          <Route path="read" element={<ReadGrid uid={uid} />} />
          <Route path="to-read" element={<QueueList uid={uid} />} />
          <Route path="discover" element={<DiscoverPage uid={uid} />} />
          <Route path="*" element={<Navigate to="read" replace />} />
        </Routes>
      </main>

      <BottomSheet uid={uid} />
    </div>
  )
}
