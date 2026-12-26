// @vitest-environment jsdom
import { ThemeProvider, useToast } from '@prisme/ui';
import { describe, expect, it, vi } from 'vitest';
import { buttonStarting, click, renderInto } from '@/test-support/dom';
import { AppFrame } from './app-frame';

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }),
  usePathname: () => '/create/initiative',
}));
vi.mock('./capture-areas', () => ({ loadAreasForCapture: vi.fn() }));

/** A form that reports, the way a creation does, then leaves for another screen. */
function Sender() {
  const { toast } = useToast();
  return (
    <button
      type="button"
      onClick={() => {
        toast({ title: 'Created' });
      }}
    >
      Send
    </button>
  );
}

describe('a message across a navigation between route groups', () => {
  it('survives the frame of the screen it came from', () => {
    // The theme provider stands for the root layout, as the toast provider does.
    const { rerender } = renderInto(
      <ThemeProvider initial="system">
        <AppFrame key="create">
          <Sender />
        </AppFrame>
      </ThemeProvider>,
    );
    click(buttonStarting('Send'));
    expect(document.body.textContent).toContain('Created');

    // A different route group mounts its own frame.
    rerender(
      <ThemeProvider initial="system">
        <AppFrame key="backlog">
          <p>next screen</p>
        </AppFrame>
      </ThemeProvider>,
    );

    expect(document.body.textContent).toContain('next screen');
    expect(document.body.textContent).toContain('Created');
  });
});
