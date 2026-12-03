import { fireEvent, render, screen } from '@testing-library/react';
import { Mail } from 'lucide-react';
import { describe, expect, it, vi } from 'vitest';

import { CATEGORY_COLORS } from '@/lib/category-catalog';

import { BrandLogo } from './brand-logo';
import { CategoryTag } from './category-tag';
import { FeedbackState } from './feedback-state';
import { Field } from './field';
import { PasswordField } from './password-field';
import { TransactionIndicator } from './transaction-indicator';

describe('componentes do Financy', () => {
  it('concatena a descrição externa, ajuda e erro e associa um rótulo ao campo', () => {
    render(
      <>
        <p id="external">Descreve o campo.</p>
        <Field
          label="E-mail"
          icon={<Mail />}
          help="Use o e-mail cadastrado."
          error="Informe um e-mail válido."
          aria-describedby="external"
        />
      </>,
    );
    const input = screen.getByRole('textbox', { name: 'E-mail' });

    expect(input).toHaveAttribute('aria-invalid', 'true');
    expect(input).toHaveAccessibleDescription(
      'Descreve o campo. Use o e-mail cadastrado. Informe um e-mail válido.',
    );
  });

  it('alterna a visibilidade da senha, mantém o valor e deixa o botão fora da submissão', () => {
    render(<PasswordField label="Senha" />);
    const input = screen.getByLabelText('Senha');
    fireEvent.change(input, { target: { value: 'amostra123' } });
    const showButton = screen.getByRole('button', { name: 'Mostrar senha' });

    expect(showButton).toHaveAttribute('type', 'button');
    expect(input).toHaveAttribute('type', 'password');
    fireEvent.click(showButton);
    expect(input).toHaveAttribute('type', 'text');
    expect(input).toHaveValue('amostra123');
    fireEvent.click(screen.getByRole('button', { name: 'Ocultar senha' }));
    expect(input).toHaveAttribute('type', 'password');
    expect(input).toHaveValue('amostra123');
  });

  it('respeita dimensões, origem e semântica nas duas variantes da marca', () => {
    render(
      <>
        <BrandLogo variant="full" src="/mock/logo" />
        <BrandLogo variant="icon" src="/mock/symbol" decorative />
      </>,
    );
    const logo = screen.getByRole('img', { name: 'Financy' });
    expect(logo).toHaveAttribute('src', '/mock/logo');
    expect(logo).toHaveAttribute('width', '134');
    expect(logo).toHaveAttribute('height', '32');

    const symbol = screen.getByAltText('');
    expect(symbol).toHaveAttribute('src', '/mock/symbol');
    expect(symbol).toHaveAttribute('width', '40');
    expect(symbol).toHaveAttribute('height', '40');
  });

  it.each(CATEGORY_COLORS)(
    'usa tokens e mantém a escala tipográfica da tag %s',
    (color) => {
      render(<CategoryTag color={color}>Categoria</CategoryTag>);
      expect(screen.getByText('Categoria')).toHaveClass(
        'text-caption',
        'bg-category-' + color + '-light',
        'text-category-' + color + (color === 'yellow' ? '-text' : '-dark'),
      );
    },
  );

  it.each([
    ['INCOME', 'Entrada'],
    ['EXPENSE', 'Saída'],
  ] as const)('identifica %s também por texto', (type, label) => {
    render(<TransactionIndicator type={type} />);
    expect(screen.getByText(label)).toBeInTheDocument();
  });

  it('anuncia carregamento e erro e executa a nova tentativa quando fornecida', () => {
    const onRetry = vi.fn();
    const { rerender } = render(
      <FeedbackState state="loading" message="Carregando" />,
    );
    expect(screen.getByRole('status')).toHaveTextContent('Carregando');

    rerender(<FeedbackState state="error" message="Falha" onRetry={onRetry} />);
    expect(screen.getByRole('alert')).toHaveTextContent('Falha');
    fireEvent.click(screen.getByRole('button', { name: 'Tentar novamente' }));
    expect(onRetry).toHaveBeenCalledOnce();
  });
});
