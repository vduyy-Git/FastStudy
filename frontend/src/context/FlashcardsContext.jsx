import { createContext, useCallback, useContext, useMemo, useState } from 'react';

const FlashcardsContext = createContext(null);

export function FlashcardsProvider({ children }) {
  const [navState, setNavState] = useState({
    mode: 'learn',
    category: 'kanji',
    level: 'basic',
    reviewSummary: { kanji: 0, vocab: 0, grammar: 0 },
  });

  const [handlers, setHandlers] = useState({
    onSelectLearn: null,
    onSelectReview: null,
  });

  const registerFlashcardsHandlers = useCallback((nextHandlers) => {
    setHandlers(nextHandlers);
  }, []);

  const value = useMemo(
    () => ({
      navState,
      setNavState,
      onSelectLearn: handlers.onSelectLearn,
      onSelectReview: handlers.onSelectReview,
      registerFlashcardsHandlers,
    }),
    [navState, handlers, registerFlashcardsHandlers]
  );

  return <FlashcardsContext.Provider value={value}>{children}</FlashcardsContext.Provider>;
}

export function useFlashcardsNav() {
  return useContext(FlashcardsContext);
}
