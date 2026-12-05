import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { Check, X } from "lucide-react";
import { Button } from "./Button";

interface ToastMessage {
  id: number;
  title: string;
  description?: string;
}

interface ToastContextValue {
  toast: (message: Omit<ToastMessage, "id">) => void;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [messages, setMessages] = useState<ToastMessage[]>([]);
  const nextId = useRef(0);

  const dismiss = useCallback((id: number) => {
    setMessages((items) => items.filter((item) => item.id !== id));
  }, []);

  const toast = useCallback((message: Omit<ToastMessage, "id">) => {
    const id = nextId.current++;
    setMessages((items) => [...items, { ...message, id }]);
  }, []);

  useEffect(() => {
    if (messages.length === 0) return;
    const timers = messages.map((message) =>
      window.setTimeout(() => dismiss(message.id), 4500),
    );
    return () => timers.forEach(window.clearTimeout);
  }, [dismiss, messages]);

  const value = useMemo(() => ({ toast }), [toast]);

  return (
    <ToastContext.Provider value={value}>
      {children}
      <div
        className="toast-region"
        aria-live="polite"
        aria-relevant="additions"
      >
        {messages.map((message) => (
          <div className="toast-card" role="status" key={message.id}>
            <span className="toast-card__icon">
              <Check size={15} aria-hidden="true" />
            </span>
            <div className="toast-card__copy">
              <strong>{message.title}</strong>
              {message.description ? <span>{message.description}</span> : null}
            </div>
            <Button
              variant="ghost"
              size="icon"
              aria-label="Dismiss notification"
              onClick={() => dismiss(message.id)}
            >
              <X size={15} aria-hidden="true" />
            </Button>
          </div>
        ))}
      </div>
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) throw new Error("useToast must be used within ToastProvider");
  return context;
}
