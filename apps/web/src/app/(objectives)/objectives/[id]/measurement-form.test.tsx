// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import { buttonStarting, click, renderInto, settle, typeInto } from '@/test-support/dom';
import { MeasurementForm } from './measurement-form';

const { addMeasurement } = vi.hoisted(() => ({ addMeasurement: vi.fn() }));
vi.mock('../objective-actions', () => ({ addMeasurement }));
vi.mock('next/navigation', () => ({ useRouter: () => ({ push: vi.fn(), refresh: vi.fn() }) }));

function valueInput(): HTMLInputElement {
  const input = document.getElementById('measure-kr-001');
  if (!(input instanceof HTMLInputElement)) throw new Error('no value input');
  return input;
}

describe('MeasurementForm value', () => {
  it('reads a decimal comma as the decimal point', async () => {
    addMeasurement.mockResolvedValue({ ok: true, title: 'Appended', description: '' });
    renderInto(<MeasurementForm keyResultId="kr-001" objectiveId="obj-001" unit="hours" />);

    typeInto(valueInput(), '1,5');
    click(buttonStarting('Append'));
    await settle();

    expect(addMeasurement).toHaveBeenCalledWith(expect.objectContaining({ value: 1.5 }));
  });

  it('disables Append and says so when the value is not a number', () => {
    renderInto(<MeasurementForm keyResultId="kr-001" objectiveId="obj-001" unit="hours" />);

    typeInto(valueInput(), 'abc');

    expect(buttonStarting('Append').disabled).toBe(true);
    expect(document.body.textContent).toContain('Write one number, such as 12.5 or 12,5.');
  });
});
