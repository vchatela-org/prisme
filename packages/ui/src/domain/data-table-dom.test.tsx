// @vitest-environment jsdom
import { useState } from 'react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Dialog, DialogContent, DialogTitle } from '../primitives/dialog.js';
import { DataTable, type DataTableColumn } from './data-table.js';

/**
 * **Keys and focus pressed inside a cell belong to the cell's controls.**
 *
 * A table's keyboard handling sits on the table and the cells, and React
 * events bubble through portals: a key pressed in a button inside a cell, or
 * in a popover or dialog opened from one, reaches the table as if the grid had
 * received it. Each case below is one of those leaks, proven in a browser
 * before this file existed.
 *
 * jsdom has no layout, so the observers and scroll hooks Radix reaches for are
 * stubbed. Nothing asserted here depends on them.
 */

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

const mounted: Array<() => void> = [];

afterEach(() => {
  for (const unmount of mounted.splice(0)) unmount();
  document.body.innerHTML = '';
});

interface Row {
  id: string;
  title: string;
}

/** A cell with a button, and a dialog with a text box it opens. */
function NoteCell() {
  const [open, setOpen] = useState(false);
  return (
    <>
      <button
        type="button"
        onClick={() => {
          setOpen(true);
        }}
      >
        Open note
      </button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent>
          <DialogTitle>Note</DialogTitle>
          <input aria-label="Note text" />
        </DialogContent>
      </Dialog>
    </>
  );
}

const ROWS: Row[] = [
  { id: 'a', title: 'Passport renewed' },
  { id: 'b', title: 'Draught-proofing done' },
];

function columns(withDialog: boolean): DataTableColumn<Row>[] {
  return [
    { id: 'title', header: 'Title', cell: (row) => row.title },
    {
      id: 'action',
      header: 'Action',
      cell: (row) =>
        withDialog ? (
          row.id === 'a' ? (
            <NoteCell />
          ) : (
            <button type="button">Status</button>
          )
        ) : (
          <button type="button">Status</button>
        ),
    },
  ];
}

function mount(node: React.ReactElement): HTMLElement {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() => {
    root.render(node);
  });
  mounted.push(() => {
    act(() => {
      root.unmount();
    });
  });
  return host;
}

function keydown(target: Element, key: string): KeyboardEvent {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  act(() => {
    target.dispatchEvent(event);
  });
  return event;
}

function cellAt(host: HTMLElement, row: number, col: number): HTMLTableCellElement {
  const cell = host.querySelectorAll('tbody tr')[row]?.querySelectorAll('td')[col];
  if (!cell) throw new Error(`no cell ${String(row)}:${String(col)}`);
  return cell;
}

describe('DataTable keys pressed inside a cell', () => {
  it('Enter on a button inside a cell does not activate the row', () => {
    const onRowActivate = vi.fn();
    const host = mount(
      <DataTable
        columns={columns(false)}
        rows={ROWS}
        getRowId={(row) => row.id}
        caption="Initiatives"
        onRowActivate={onRowActivate}
      />,
    );
    const button = host.querySelectorAll('tbody button')[0];
    if (!button) throw new Error('no button');

    const event = keydown(button, 'Enter');

    expect(onRowActivate).not.toHaveBeenCalled();
    expect(event.defaultPrevented).toBe(false);
  });

  it('Enter on the cell itself activates its row', () => {
    const onRowActivate = vi.fn();
    const host = mount(
      <DataTable
        columns={columns(false)}
        rows={ROWS}
        getRowId={(row) => row.id}
        caption="Initiatives"
        onRowActivate={onRowActivate}
      />,
    );
    const cell = cellAt(host, 0, 0);
    act(() => {
      cell.focus();
    });

    keydown(cell, 'Enter');

    expect(onRowActivate).toHaveBeenCalledWith(ROWS[0]);
  });

  it('ArrowLeft in a text box inside a dialog opened from a cell leaves the box alone', () => {
    const host = mount(
      <DataTable
        columns={columns(true)}
        rows={ROWS}
        getRowId={(row) => row.id}
        caption="Initiatives"
      />,
    );
    // Focus the cell in column 1 so that a grid ArrowLeft would have somewhere to go.
    act(() => {
      cellAt(host, 0, 1).focus();
    });
    const open = cellAt(host, 0, 1).querySelector('button');
    if (!open) throw new Error('no open button');
    act(() => {
      open.click();
    });
    const input = document.querySelector<HTMLInputElement>('input[aria-label="Note text"]');
    if (!input) throw new Error('dialog did not open');
    act(() => {
      input.focus();
    });

    const event = keydown(input, 'ArrowLeft');

    expect(event.defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(input);
  });

  it('ArrowDown on a focused cell moves focus to the cell below', () => {
    const host = mount(
      <DataTable
        columns={columns(false)}
        rows={ROWS}
        getRowId={(row) => row.id}
        caption="Initiatives"
      />,
    );
    const cell = cellAt(host, 0, 0);
    act(() => {
      cell.focus();
    });

    keydown(cell, 'ArrowDown');

    expect(document.activeElement).toBe(cellAt(host, 1, 0));
  });

  it('arrows move from a header that does not sort after a click on it', () => {
    const host = mount(
      <DataTable
        columns={columns(false)}
        rows={ROWS}
        getRowId={(row) => row.id}
        caption="Initiatives"
      />,
    );
    // Move the grid's focus to a body cell, so that the stored position is not the header's.
    act(() => {
      cellAt(host, 0, 0).focus();
    });
    const header = host.querySelectorAll('thead th')[1]?.querySelector('span');
    if (!header) throw new Error('no header span');
    act(() => {
      header.focus();
    });

    keydown(header, 'ArrowDown');

    expect(document.activeElement).toBe(cellAt(host, 0, 1));
  });

  it('arrows move from where a row went when a refresh reorders the rows', () => {
    const a: Row = { id: 'a', title: 'Passport renewed' };
    const b: Row = { id: 'b', title: 'Draught-proofing done' };
    const c: Row = { id: 'c', title: 'Boiler serviced' };
    const d: Row = { id: 'd', title: 'Gutters cleared' };
    const host = document.createElement('div');
    document.body.appendChild(host);
    const root = createRoot(host);
    mounted.push(() => {
      act(() => {
        root.unmount();
      });
    });
    const table = (rows: Row[]) => (
      <DataTable
        columns={columns(false)}
        rows={rows}
        getRowId={(row) => row.id}
        caption="Initiatives"
      />
    );
    act(() => {
      root.render(table([a, b, c, d]));
    });
    act(() => {
      cellAt(host, 0, 1).focus();
    });

    // A refresh moves row A from the first place to the third.
    act(() => {
      root.render(table([b, c, a, d]));
    });
    expect(document.activeElement).toBe(cellAt(host, 2, 1));

    keydown(cellAt(host, 2, 1), 'ArrowDown');

    expect(document.activeElement).toBe(cellAt(host, 3, 1));
  });
});
