import { useEffect, useState } from 'react'
import { acceptMission, completeMission, subscribeToMission } from '../firebase/firestore'
import type { Mission } from '../types/mission'

/** The viewed profile's active mission — subscribed regardless of ownership, since it's a badge
 *  like any other on a public profile. Accept/complete are no-ops without a signed-in owner uid. */
export function useMission(uid: string | undefined) {
  const [mission, setMission] = useState<Mission | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (!uid) {
      setMission(null)
      setLoading(false)
      return
    }
    setLoading(true)
    return subscribeToMission(uid, (next) => {
      setMission(next)
      setLoading(false)
    })
  }, [uid])

  async function accept(newMission: Omit<Mission, 'acceptedAt'>) {
    if (!uid) return
    await acceptMission(uid, newMission)
  }

  async function complete(current: Mission) {
    if (!uid) return
    await completeMission(uid, current)
  }

  return { mission, loading, acceptMission: accept, completeMission: complete }
}
