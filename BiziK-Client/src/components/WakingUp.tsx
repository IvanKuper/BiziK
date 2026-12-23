import { FunctionComponent, useEffect, useState } from "react";

// The free server sleeps when idle; say so when a wait gets long
const WakingUp: FunctionComponent = () => {
  const [isSlow, setIsSlow] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setIsSlow(true), 3000);
    return () => clearTimeout(timer);
  }, []);
  return isSlow ? (
    <p className="mx-auto max-w-sm text-center text-sm text-slate-600 dark:text-slate-300">
      Waking up the free server. The first load can take up to a minute.
    </p>
  ) : null;
};

export default WakingUp;
