import { useEffect, useState } from 'react';

// Returns true once `active` has stayed true for `delayMs`.
// Used on the login pages: if signing in takes long, the server is probably
// waking up from sleep, and we tell the user instead of looking frozen.
export function useSlowHint(active: boolean, delayMs = 4000): boolean {
  const [slow, setSlow] = useState(false);

  useEffect(() => {
    if (!active) {
      setSlow(false);
      return;
    }
    const timer = setTimeout(() => setSlow(true), delayMs);
    return () => clearTimeout(timer);
  }, [active, delayMs]);

  return slow;
}
