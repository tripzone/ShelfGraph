import { useEffect, useState } from 'react'
import { subscribeToAccomplishments } from '../firebase/firestore'
import type { Accomplishment } from '../types/mission'

/** The viewed profile's completed-mission log — read-only everywhere, like the rest of this badge set. */
export function useAccomplishments(uid: string | undefined) {
  const [accomplishments, setAccomplishments] = useState<Accomplishment[]>([])
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!uid) {
      setAccomplishments([])
      setLoading(false)
      return
    }
    setLoading(true)
    return subscribeToAccomplishments(uid, (next) => {
      setAccomplishments(next)
      setLoading(false)
    })
  }, [uid])

  return { accomplishments, loading }
}
