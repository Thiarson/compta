import { useEffect, useState } from 'react';

export function useCooldown() {
  const [secondsLeft, setSecondsLeft] = useState(0);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timeout = setTimeout(() => setSecondsLeft((seconds) => seconds - 1), 1000);
    return () => clearTimeout(timeout);
  }, [secondsLeft]);

  return { secondsLeft, startCooldown: setSecondsLeft };
}
