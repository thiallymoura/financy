import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';

import { TransactionAmountField } from './transaction-amount-field';
import { parseBrlInput } from './transaction-schemas';

function mountAmount(initial = '') {
  function Form() {
    const [amount, setAmount] = useState(initial);
    return <TransactionAmountField value={amount} onChange={setAmount} />;
  }
  render(<Form />);
  return screen.getByLabelText<HTMLInputElement>('Valor');
}

function edit(input: HTMLInputElement, text: string, inputType = 'insertText') {
  const start = input.selectionStart ?? 0;
  const end = input.selectionEnd ?? start;
  const value = input.value.slice(0, start) + text + input.value.slice(end);
  fireEvent.input(input, {
    inputType,
    data: text,
    target: {
      value,
      selectionStart: start + text.length,
      selectionEnd: start + text.length,
    },
  });
}

describe('Campo monetário de transações', () => {
  it('formata centavos a cada tecla e mantém o cursor no fim', () => {
    const input = mountAmount();
    expect(input.placeholder).toBe('0,00');
    expect(input).toHaveAttribute('inputmode', 'numeric');
    for (const [digit, expected] of [
      ['1', '0,01'],
      ['0', '0,10'],
      ['3', '1,03'],
      ['2', '10,32'],
    ]) {
      edit(input, digit);
      expect(input).toHaveValue(expected);
      expect(input.selectionStart).toBe(expected.length);
    }
    expect(parseBrlInput(input.value)).toBe('10.32');
    expect(screen.getAllByText('R$')).toHaveLength(1);
  });

  it.each([
    ['15000', '150,00', '150.00'],
    ['150000', '1.500,00', '1500.00'],
    ['1234567', '12.345,67', '12345.67'],
    ['999999999999999', '9.999.999.999.999,99', '9999999999999.99'],
  ])(
    'digita %s como centavos e agrupa milhares',
    (keys, display, canonical) => {
      const input = mountAmount();
      for (const key of keys) edit(input, key);
      expect(input).toHaveValue(display);
      expect(parseBrlInput(input.value)).toBe(canonical);
    },
  );

  it('descarta o último centavo com Backspace até limpar o campo', () => {
    const input = mountAmount('10,32');
    for (const expected of ['1,03', '0,10', '0,01', '']) {
      input.setSelectionRange(input.value.length - 1, input.value.length);
      edit(input, '', 'deleteContentBackward');
      expect(input).toHaveValue(expected);
      expect(input.selectionStart).toBe(expected.length);
    }
  });

  it('preserva a entrada inválida para validação sem truncar o excesso', () => {
    const input = mountAmount('9.999.999.999.999,99');
    input.setSelectionRange(input.value.length, input.value.length);
    edit(input, '9');
    expect(input).toHaveValue('9.999.999.999.999,999');
    expect(parseBrlInput(input.value)).toBeUndefined();
  });

  it.each([
    ['R$\u00a012.345,67', '12.345,67', '12345.67'],
    ['1.500,32', '1.500,32', '1500.32'],
    ['1500', '1.500,00', '1500.00'],
    ['9.999.999.999.999,99', '9.999.999.999.999,99', '9999999999999.99'],
    ['0,01', '0,01', '0.01'],
    ['-5,40', '-5,40', undefined],
    ['1.23,45', '1.23,45', undefined],
    ['10.000.000.000.000,00', '10.000.000.000.000,00', undefined],
  ])('cola %s como um valor inteiro do campo', (text, expected, canonical) => {
    const input = mountAmount('12,30');
    fireEvent.paste(input, { clipboardData: { getData: () => text } });
    expect(input).toHaveValue(expected);
    expect(parseBrlInput(input.value)).toBe(canonical);
  });

  it('edita no meio de um valor, comporta seleção total e restaura campo vazio', () => {
    const input = mountAmount('1.234,56');
    input.setSelectionRange(2, 3);
    edit(input, '9');
    expect(input).toHaveValue('1.934,56');
    expect(input.selectionStart).toBe(input.value.length);
    input.select();
    edit(input, '7');
    expect(input).toHaveValue('0,07');
    input.select();
    edit(input, '', 'deleteContentBackward');
    expect(input).toHaveValue('');
    expect(input).toHaveAttribute('placeholder', '0,00');
  });
});
