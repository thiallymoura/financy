import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { Button } from './button';
import { Dialog, DialogContent } from './dialog';
import { Tooltip } from './tooltip';

function advance(ms = 350) {
  act(() => vi.advanceTimersByTime(ms));
}

describe('Tooltip do Design System', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('abre com atraso por ponteiro, permite passar sobre o texto e fecha ao sair', () => {
    render(<Button tooltip="Editar" aria-label="Editar Mercado" />);
    const trigger = screen.getByRole('button', { name: 'Editar Mercado' });
    fireEvent.pointerOver(trigger);
    advance(300);
    expect(screen.queryByText('Editar')).not.toBeInTheDocument();
    advance(50);
    const hint = screen.getByText('Editar');
    expect(hint).toHaveAttribute('role', 'tooltip');
    fireEvent.pointerOut(trigger);
    fireEvent.pointerOver(hint);
    advance(200);
    expect(hint).toBeInTheDocument();
    fireEvent.pointerOut(hint);
    advance(120);
    expect(hint).not.toBeInTheDocument();
    expect(trigger).toHaveAccessibleName('Editar Mercado');
  });

  it('abre pelo foco de um rádio e fecha com Escape sem fechar o diálogo', () => {
    const onOpenChange = vi.fn();
    render(
      <Dialog open onOpenChange={onOpenChange}>
        <DialogContent title="Categoria" description="Selecione um ícone">
          <Tooltip label="Carro">
            <label>
              <input type="radio" aria-label="Carro" />
            </label>
          </Tooltip>
        </DialogContent>
      </Dialog>,
    );
    const radio = screen.getByRole('radio', { name: 'Carro' });
    act(() => radio.focus());
    advance();
    expect(screen.getByText('Carro')).toBeInTheDocument();
    fireEvent.keyDown(radio, { key: 'Escape' });
    expect(screen.queryByText('Carro')).not.toBeInTheDocument();
    expect(onOpenChange).not.toHaveBeenCalled();
    expect(radio).toHaveFocus();
    fireEvent.click(radio);
    expect(radio).toBeChecked();
  });

  it('suprime o tooltip com aria-disabled e em opções de um fieldset desabilitado', () => {
    render(
      <>
        <Button
          aria-label="Excluir Mercado"
          aria-disabled="true"
          tooltip="Excluir"
        />
        <fieldset disabled>
          <Tooltip label="Verde">
            <label data-choice>
              <input type="radio" aria-label="Verde" />
            </label>
          </Tooltip>
        </fieldset>
      </>,
    );
    const trigger = screen.getByRole('button', { name: 'Excluir Mercado' });
    fireEvent.pointerOver(trigger);
    act(() => trigger.focus());
    fireEvent.pointerOver(
      screen.getByRole('radio', { name: 'Verde' }).parentElement!,
    );
    advance();
    expect(
      screen.queryByRole('tooltip', { hidden: true }),
    ).not.toBeInTheDocument();
  });
});
