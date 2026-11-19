import React, { useEffect, useRef, useState, memo } from 'react';
import { fetchPaymentStatus } from '../common/utils/onlinePayment';

const POLL_MS = 3000;
const MAX_POLLS = 10;
const FINAL = Object.freeze(['COMPLETED', 'FAILED', 'NEEDREFUND', 'REFUNDED']);

const TEXT = Object.freeze({
  en: {
    checking: 'Confirming your payment…',
    COMPLETED: 'Payment confirmed. Thank you!',
    FAILED: 'The payment did not go through.',
    NEEDREFUND: 'Payment received after cancellation. A refund will be processed.',
    REFUNDED: 'This payment was refunded.',
    PENDING: 'We have not received the confirmation yet. This can take a minute.',
    error: 'Could not check the payment status.',
    retry: 'Check again',
    back: 'Back',
  },
  ar: {
    checking: 'جارٍ تأكيد الدفع…',
    COMPLETED: 'تم تأكيد الدفع. شكراً لك!',
    FAILED: 'لم تتم عملية الدفع.',
    NEEDREFUND: 'تم الدفع بعد الإلغاء وسيتم رد المبلغ.',
    REFUNDED: 'تم رد هذه الدفعة.',
    PENDING: 'لم يصلنا التأكيد بعد، وقد يستغرق ذلك دقيقة.',
    error: 'تعذر التحقق من حالة الدفع.',
    retry: 'تحقق مرة أخرى',
    back: 'رجوع',
  },
});

const PaymentResult = ({ backTo = '/subscription', language = 'en' }) => {
  const t = TEXT[language] || TEXT.en;
  const [state, setState] = useState({ phase: 'checking', status: null });
  const [round, setRound] = useState(0);
  const abortRef = useRef(null);

  useEffect(() => {
    const pid = new URLSearchParams(window.location.search).get('pid');
    const controller = new AbortController();
    abortRef.current = controller;
    let timer;
    let polls = 0;

    const run = async () => {
      try {
        const data = await fetchPaymentStatus(pid, controller.signal);
        if (controller.signal.aborted) return;
        polls += 1;
        if (FINAL.includes(data.status)) {
          setState({ phase: 'done', status: data.status });
          return;
        }
        if (polls >= MAX_POLLS) {
          setState({ phase: 'done', status: 'PENDING' });
          return;
        }
        timer = setTimeout(run, POLL_MS);
      } catch {
        if (!controller.signal.aborted) setState({ phase: 'error', status: null });
      }
    };

    setState({ phase: 'checking', status: null });
    run();
    return () => {
      controller.abort();
      clearTimeout(timer);
    };
  }, [round]);

  const retry = () => setRound((n) => n + 1);
  const goBack = () => window.location.assign(backTo);

  const message = state.phase === 'checking'
    ? t.checking
    : state.phase === 'error'
      ? t.error
      : t[state.status] || t.PENDING;

  const canRetry = state.phase === 'error' || state.status === 'PENDING';

  return (
    <div className="mx-auto mt-24 max-w-md space-y-4 px-4 text-center" role="status" aria-live="polite">
      <p className="text-lg font-extrabold">{message}</p>
      <div className="flex justify-center gap-2">
        {canRetry && (
          <button type="button" onClick={retry} className="border-2 px-4 py-2 text-xs font-extrabold uppercase">
            {t.retry}
          </button>
        )}
        {state.phase !== 'checking' && (
          <button type="button" onClick={goBack} className="border-2 px-4 py-2 text-xs font-extrabold uppercase">
            {t.back}
          </button>
        )}
      </div>
    </div>
  );
};

export default memo(PaymentResult);