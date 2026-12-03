import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { expect, it } from 'vitest';

import { App } from '@/app/app';

it('disponibiliza a galeria em desenvolvimento com a marca, o catálogo e os exemplos', async () => {
  render(
    <MemoryRouter initialEntries={['/design-system']}>
      <App />
    </MemoryRouter>,
  );

  expect(
    await screen.findByRole('heading', { name: 'Design System Financy' }),
  ).toBeInTheDocument();
  expect(screen.getByRole('img', { name: 'Financy' })).toHaveAttribute(
    'src',
    '/__financy-brand/Logo.png',
  );
  expect(
    within(
      screen.getByRole('list', { name: 'Ícones Lucide de categorias' }),
    ).getAllByRole('listitem'),
  ).toHaveLength(16);
  expect(
    screen.getByRole('checkbox', { name: 'Lembrar-me' }),
  ).toBeInTheDocument();
  expect(
    screen.getByRole('combobox', { name: 'Opções de exemplo' }),
  ).toBeInTheDocument();
});
