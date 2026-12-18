import { useEffect, useRef } from 'react';
import { useApp } from '../context/AppContext';
import { useToast } from './ToastProvider';

const TRANSIENT_ERROR_MS = 4000;

const ToastBridge: React.FC = () => {
  const { feedback, hideFeedback } = useApp();
  const toast = useToast();
  const lastShown = useRef<string | null>(null);

  useEffect(() => {
    if (!feedback.visible || !feedback.message) return;

    const signature = `${feedback.message}|${feedback.type}`;
    if (lastShown.current === signature) return;
    lastShown.current = signature;

    toast.show({
      variant: feedback.type,
      title: feedback.message,
      action: feedback.onUndo
        ? { label: 'Undo', onPress: feedback.onUndo }
        : undefined,
      duration: feedback.type === 'error' ? TRANSIENT_ERROR_MS : undefined,
    });

    hideFeedback();
  }, [feedback, toast, hideFeedback]);

  useEffect(() => {
    if (!feedback.visible) lastShown.current = null;
  }, [feedback.visible]);

  return null;
};

export default ToastBridge;
