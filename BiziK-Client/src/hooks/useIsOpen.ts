import { useCallback, useEffect, useRef } from "react";

// Tells a late answer whether the form that asked for it is still on the page.
// The address cannot tell: the same form may have been closed and opened again.
export const useIsOpen = () => {
  const isOpen = useRef(false);
  useEffect(() => {
    isOpen.current = true;
    return () => {
      isOpen.current = false;
    };
  }, []);
  return useCallback(() => isOpen.current, []);
};
