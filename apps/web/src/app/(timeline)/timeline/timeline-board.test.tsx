// @vitest-environment jsdom
import { act } from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { Timeline, TimelineEntry } from '@/lib/contracts';
import { renderInto } from '@/test-support/dom';
import { TimelineBoard } from './timeline-board';

const { previewMove } = vi.hoisted(() => ({ previewMove: vi.fn() }));
vi.mock('./replan-actions', () => ({ previewMove, commitMove: vi.fn() }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

const ENTRY: TimelineEntry = {
  initiativeId: 'init-001',
  title: 'Fence replaced',
  areaKey: 'craft',
  projectId: null,
  status: 'next',
  durationDays: 10,
  plannedStart: '2027-01-11',
  plannedEnd: '2027-01-22',
  earliestStart: '2027-01-11',
  earliestFinish: '2027-01-22',
  latestStart: '2027-01-11',
  latestFinish: '2027-01-22',
  slackDays: 0,
  onCriticalPath: false,
  deadline: null,
  deadlineFeasible: true,
  deadlineSlackDays: null,
  boundBy: 'none',
  boundByIds: [],
};

const TIMELINE: Timeline = {
  projectStart: '2027-01-04',
  projectEnd: '2027-02-26',
  weightYear: 2027,
  weightsStale: false,
  initiatives: [ENTRY],
  edges: [],
  criticalPath: [],
  minSlackDays: 0,
  infeasibleDeadlines: [],
  danglingRefs: [],
  areaSlots: [{ areaKey: 'craft', slots: 1 }],
};

function bar(host: HTMLElement): SVGGElement {
  const found = host.querySelector<SVGGElement>('g[role="button"]');
  if (!found) throw new Error('no bar');
  return found;
}

/** The bar's hit target, whose x follows the bar. */
function barX(host: HTMLElement): string | null {
  return bar(host).querySelector('rect')?.getAttribute('x') ?? null;
}

function pointer(target: Element, type: string, clientX: number): void {
  act(() => {
    target.dispatchEvent(new MouseEvent(type, { bubbles: true, clientX, button: 0 }));
  });
}

describe('TimelineBoard drag', () => {
  it('puts the bar back where it was when the pointer is cancelled, and asks the plan nothing', () => {
    const { host } = renderInto(
      <TimelineBoard
        timeline={TIMELINE}
        areas={[{ key: 'craft', name: 'Craft', kind: 'area' }]}
        projects={[]}
        today="2027-01-04"
      />,
    );
    const before = barX(host);

    pointer(bar(host), 'pointerdown', 100);
    pointer(bar(host), 'pointermove', 121);
    expect(barX(host)).not.toBe(before);

    pointer(bar(host), 'pointercancel', 121);

    expect(barX(host)).toBe(before);
    expect(previewMove).not.toHaveBeenCalled();
  });

  it('draws the capacity wash below the axis, level with the first row', () => {
    const { host } = renderInto(
      <TimelineBoard
        timeline={TIMELINE}
        areas={[{ key: 'craft', name: 'Craft', kind: 'area' }]}
        projects={[]}
        today="2027-01-04"
      />,
    );
    // Group header 28 px, then the first row; the axis adds 24 px above both.
    const wash = host.querySelector('rect[fill-opacity="0.07"]');

    expect(wash?.getAttribute('y')).toBe(String(28 + 24));
  });
});
