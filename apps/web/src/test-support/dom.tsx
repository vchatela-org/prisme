// @vitest-environment jsdom
/**
 * Mounts a web component the way the app does, for jsdom component tests.
 *
 * jsdom has no layout or observers, so the few APIs Radix reaches for are
 * stubbed here. Nothing a test asserts depends on them.
 */
import { ToastProvider } from '@prisme/ui';
import { act, type ReactElement } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach } from 'vitest';

class NoopObserver {
  observe(): void {}
  unobserve(): void {}
  disconnect(): void {}
  takeRecords(): [] {
    return [];
  }
}
globalThis.ResizeObserver = NoopObserver;
globalThis.IntersectionObserver = NoopObserver as unknown as typeof IntersectionObserver;
Element.prototype.scrollIntoView = () => {};
Element.prototype.hasPointerCapture = () => false;
Element.prototype.setPointerCapture = () => {};
Element.prototype.releasePointerCapture = () => {};
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

const unmounts: Array<() => void> = [];

afterEach(() => {
  for (const unmount of unmounts.splice(0)) unmount();
  document.body.innerHTML = '';
});

/** Renders inside the toast provider. `rerender` is a new render of the same root. */
export function renderInto(initial: ReactElement): {
  host: HTMLElement;
  rerender: (node: ReactElement) => void;
} {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  const wrap = (node: ReactElement) => <ToastProvider>{node}</ToastProvider>;
  act(() => {
    root.render(wrap(initial));
  });
  unmounts.push(() => {
    act(() => {
      root.unmount();
    });
  });
  return {
    host,
    rerender: (node) => {
      act(() => {
        root.render(wrap(node));
      });
    },
  };
}

/** Lets pending transitions and promises finish. */
export async function settle(): Promise<void> {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 0));
  });
}

/** Types into a controlled input the way a reader does: the native setter, then `input`. */
export function typeInto(input: HTMLInputElement, value: string): void {
  const descriptor = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
  act(() => {
    descriptor?.set?.call(input, value);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
}

/** The button whose text starts with `text`. Portals included. */
export function buttonStarting(text: string): HTMLButtonElement {
  const found = [...document.querySelectorAll('button')].find((button) =>
    (button.textContent ?? '').trim().startsWith(text),
  );
  if (!found) throw new Error(`no button starting with "${text}"`);
  return found;
}

export function click(element: HTMLElement): void {
  act(() => {
    element.click();
  });
}
