import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from 'react';
import { isModelReady } from '@/lib/cnn';

export type ModelStatus = 'initializing' | 'ready';

interface ModelContextValue {
  status: ModelStatus;
  refresh: () => void;
}

const ModelContext = createContext<ModelContextValue>({
  status: 'initializing',
  refresh: () => {},
});

export function ModelStatusProvider({ children }: { children: ReactNode }) {
  const [status, setStatus] = useState<ModelStatus>('initializing');
  const [tick, setTick] = useState(0);

  const refresh = useCallback(() => setTick((t) => t + 1), []);

  useEffect(() => {
    if (isModelReady()) {
      setStatus('ready');
      return;
    }
    // CNN training runs in the background on first load; poll until ready.
    const id = setInterval(() => {
      if (isModelReady()) {
        setStatus('ready');
        clearInterval(id);
      }
    }, 500);
    return () => clearInterval(id);
  }, [tick]);

  return (
    <ModelContext.Provider value={{ status, refresh }}>
      {children}
    </ModelContext.Provider>
  );
}

export function useModelStatus() {
  return useContext(ModelContext);
}
