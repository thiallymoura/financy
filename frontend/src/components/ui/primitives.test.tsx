import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

import { Button } from './button';
import { Checkbox } from './checkbox';
import { Dialog, DialogContent, DialogTrigger } from './dialog';
import { Label } from './label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './select';

describe('primitivas de interação', () => {
  it('aplica a variante quadrada destrutiva e aciona o botão pelo nome acessível', () => {
    const onClick = vi.fn();
    render(
      <Button
        variant="icon-destructive"
        size="square"
        aria-label="Excluir exemplo"
        onClick={onClick}
      />,
    );
    const button = screen.getByRole('button', { name: 'Excluir exemplo' });

    expect(button).toHaveClass('size-icon-control', 'text-destructive');
    fireEvent.click(button);
    expect(onClick).toHaveBeenCalledOnce();
  });

  it('mantém o nome durante o carregamento e bloqueia ações em ambos os estados inativos', () => {
    const onClick = vi.fn();
    render(
      <>
        <Button onClick={onClick} disabled>
          Salvar
        </Button>
        <Button onClick={onClick} loading>
          Processando
        </Button>
      </>,
    );

    const disabled = screen.getByRole('button', { name: 'Salvar' });
    const loading = screen.getByRole('button', { name: 'Processando' });
    expect(disabled).toBeDisabled();
    expect(loading).toBeDisabled();
    expect(loading).toHaveAttribute('aria-busy', 'true');
    fireEvent.click(disabled);
    fireEvent.click(loading);
    expect(onClick).not.toHaveBeenCalled();
  });

  it('compõe a ação secundária com um link navegável', () => {
    render(
      <Button variant="secondary" size="small" asChild>
        <a href="#amostra">Ver amostra</a>
      </Button>,
    );
    expect(screen.getByRole('link', { name: 'Ver amostra' })).toHaveAttribute(
      'href',
      '#amostra',
    );
  });

  it('associa o rótulo ao checkbox e anuncia a seleção', () => {
    render(
      <>
        <Checkbox id="remember" />
        <Label htmlFor="remember">Lembrar-me</Label>
      </>,
    );
    const checkbox = screen.getByRole('checkbox', { name: 'Lembrar-me' });

    expect(checkbox).not.toBeChecked();
    fireEvent.click(screen.getByText('Lembrar-me'));
    expect(checkbox).toBeChecked();
    fireEvent.click(checkbox);
    expect(checkbox).not.toBeChecked();
  });

  it('abre e seleciona uma opção por teclado', async () => {
    render(
      <Select defaultValue="one">
        <SelectTrigger aria-label="Categoria">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="one">Primeira</SelectItem>
          <SelectItem value="two">Segunda</SelectItem>
        </SelectContent>
      </Select>,
    );

    const trigger = screen.getByRole('combobox', { name: 'Categoria' });
    const scrollIntoView = HTMLElement.prototype.scrollIntoView;
    HTMLElement.prototype.scrollIntoView = vi.fn();
    try {
      trigger.focus();
      fireEvent.keyDown(trigger, { key: 'ArrowDown' });
      expect(await screen.findByRole('listbox')).toBeInTheDocument();
      const second = screen.getByRole('option', { name: 'Segunda' });
      second.focus();
      fireEvent.keyDown(second, { key: 'Enter' });
      await waitFor(() => expect(trigger).toHaveTextContent('Segunda'));
      expect(screen.queryByRole('listbox')).not.toBeInTheDocument();
    } finally {
      HTMLElement.prototype.scrollIntoView = scrollIntoView;
    }
  });

  it('fecha o diálogo com Escape e devolve o foco ao botão de abertura', async () => {
    render(
      <Dialog>
        <DialogTrigger asChild>
          <Button>Abrir</Button>
        </DialogTrigger>
        <DialogContent title="Exemplo" description="Descrição de exemplo.">
          Conteúdo
        </DialogContent>
      </Dialog>,
    );

    const trigger = screen.getByRole('button', { name: 'Abrir' });
    trigger.focus();
    fireEvent.click(trigger);
    const dialog = await screen.findByRole('dialog', { name: 'Exemplo' });
    expect(dialog).toHaveAccessibleDescription('Descrição de exemplo.');
    expect(
      screen.getByRole('button', { name: 'Fechar diálogo' }),
    ).toHaveFocus();
    fireEvent.keyDown(document, { key: 'Escape', code: 'Escape' });
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    await waitFor(() => expect(trigger).toHaveFocus());
  });
});
