// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import type { SettingsArea } from '@/lib/contracts';
import { buttonStarting, click, renderInto, settle, typeInto } from '@/test-support/dom';
import { AreaDetailsForm } from './area-details-form';

const { updateArea } = vi.hoisted(() => ({ updateArea: vi.fn() }));
vi.mock('../../settings-actions', () => ({ updateArea }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

const RUN_LANE = {
  key: 'upkeep',
  name: 'Upkeep',
  kind: 'run',
  active: true,
  rankable: false,
  runBudgetHoursPerWeek: 5,
  colorSlot: null,
  externalPageId: null,
  mappings: [],
} as SettingsArea;

function budgetInput(): HTMLInputElement {
  const input = document.getElementById('area-budget');
  if (!(input instanceof HTMLInputElement)) throw new Error('no budget input');
  return input;
}

describe('AreaDetailsForm hours budget', () => {
  it('saves a decimal comma as the decimal point', async () => {
    updateArea.mockResolvedValue({ ok: true, title: 'Saved', description: '' });
    renderInto(<AreaDetailsForm area={RUN_LANE} currentSlot={null} takenBy={{}} />);

    typeInto(budgetInput(), '7,5');
    click(buttonStarting('Save'));
    await settle();

    expect(updateArea).toHaveBeenCalledWith(
      expect.objectContaining({ runBudgetHoursPerWeek: 7.5 }),
    );
  });

  it('disables Save when the budget is not a number', () => {
    renderInto(<AreaDetailsForm area={RUN_LANE} currentSlot={null} takenBy={{}} />);

    typeInto(budgetInput(), 'abc');

    expect(buttonStarting('Save').disabled).toBe(true);
  });
});
