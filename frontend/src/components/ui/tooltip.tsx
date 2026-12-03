import { Slot } from '@radix-ui/react-slot';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type ReactElement,
} from 'react';

const OPEN_DELAY = 350;
const LEAVE_DELAY = 120;
const OPEN_EVENT = 'financy-tooltip-open';

function unavailable(trigger: HTMLElement) {
  const selector = ':disabled, [aria-disabled="true"]';
  return trigger.matches(selector) || !!trigger.querySelector(selector);
}

export function Tooltip({
  label,
  children,
}: {
  label: string;
  children: ReactElement;
}) {
  const [open, setOpen] = useState(false);
  const anchor = useRef<HTMLElement | null>(null);
  const popover = useRef<HTMLSpanElement>(null);
  const timer = useRef<number | undefined>(undefined);

  function cancelTimer() {
    window.clearTimeout(timer.current);
  }

  function close() {
    cancelTimer();
    setOpen(false);
  }

  function show(trigger: HTMLElement) {
    cancelTimer();
    if (unavailable(trigger)) return;
    anchor.current = trigger;
    timer.current = window.setTimeout(() => {
      if (trigger.isConnected && !unavailable(trigger)) setOpen(true);
    }, OPEN_DELAY);
  }

  function leave() {
    cancelTimer();
    timer.current = window.setTimeout(() => setOpen(false), LEAVE_DELAY);
  }

  useEffect(() => () => window.clearTimeout(timer.current), []);

  useLayoutEffect(() => {
    const trigger = anchor.current;
    const hint = popover.current;
    if (!open || !trigger || !hint) return;

    hint.showPopover?.();
    const rect = trigger.getBoundingClientRect();
    const bounds = hint.getBoundingClientRect();
    const left = Math.max(
      8,
      Math.min(
        rect.left + (rect.width - bounds.width) / 2,
        window.innerWidth - bounds.width - 8,
      ),
    );
    const top = rect.top - bounds.height - 6;
    hint.style.left = `${left}px`;
    hint.style.top = `${top >= 8 ? top : Math.max(8, Math.min(rect.bottom + 6, window.innerHeight - bounds.height - 8))}px`;

    function dismiss() {
      window.clearTimeout(timer.current);
      setOpen(false);
    }
    function escape(event: KeyboardEvent) {
      if (event.key !== 'Escape') return;
      event.preventDefault();
      event.stopPropagation();
      dismiss();
    }

    window.dispatchEvent(new Event(OPEN_EVENT));
    window.addEventListener(OPEN_EVENT, dismiss);
    window.addEventListener('keydown', escape, true);
    window.addEventListener('scroll', dismiss, true);
    window.addEventListener('resize', dismiss);
    return () => {
      window.removeEventListener(OPEN_EVENT, dismiss);
      window.removeEventListener('keydown', escape, true);
      window.removeEventListener('scroll', dismiss, true);
      window.removeEventListener('resize', dismiss);
    };
  }, [open]);

  return (
    <>
      <Slot
        onPointerEnter={(event) => {
          if (event.pointerType !== 'touch') show(event.currentTarget);
        }}
        onPointerLeave={leave}
        onPointerDown={close}
        onFocus={(event) => {
          if (
            event.target instanceof Element &&
            event.target.matches(':focus-visible')
          )
            show(event.currentTarget);
        }}
        onBlur={close}
      >
        {children}
      </Slot>
      {open && (
        <span
          ref={popover}
          popover="manual"
          role="tooltip"
          aria-hidden="true"
          onPointerEnter={cancelTimer}
          onPointerLeave={leave}
          className="fixed inset-auto m-0 max-w-[calc(100vw-1rem)] rounded-control border-0 bg-foreground px-2 py-1 text-center text-caption text-background shadow-sm"
        >
          {label}
        </span>
      )}
    </>
  );
}
