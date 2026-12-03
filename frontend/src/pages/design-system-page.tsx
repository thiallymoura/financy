import { LockKeyhole, Mail, Pencil, Plus, Trash2 } from 'lucide-react';
import { useState, type ReactNode } from 'react';

import { BrandLogo } from '@/components/shared/brand-logo';
import { CategoryIconTile } from '@/components/shared/category-icon';
import { CategoryTag } from '@/components/shared/category-tag';
import { FeedbackState } from '@/components/shared/feedback-state';
import { Field } from '@/components/shared/field';
import { PasswordField } from '@/components/shared/password-field';
import { TransactionIndicator } from '@/components/shared/transaction-indicator';
import { Avatar } from '@/components/ui/avatar';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Checkbox } from '@/components/ui/checkbox';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Separator } from '@/components/ui/separator';
import {
  CATEGORY_COLORS,
  CATEGORY_ICONS,
  categoryIconComponents,
} from '@/lib/category-catalog';

const palette = [
  'brand-dark',
  'brand-base',
  'gray-800',
  'gray-700',
  'gray-600',
  'gray-500',
  'gray-400',
  'gray-300',
  'gray-200',
  'gray-100',
  'white',
  'black',
  'danger',
  'success',
];

const colorLabels = {
  green: 'Verde',
  blue: 'Azul',
  purple: 'Roxo',
  pink: 'Rosa',
  red: 'Vermelho',
  orange: 'Laranja',
  yellow: 'Amarelo',
} as const;

const navigation = [
  ['cores', 'Cores'],
  ['tipografia', 'Tipografia'],
  ['controles', 'Controles'],
  ['categorias', 'Categorias'],
  ['dialogo-feedback', 'Diálogo e feedback'],
] as const;

function SampleSection({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={id + '-title'} className="scroll-mt-6">
      <Card className="min-w-0 p-4 sm:p-6">
        <h2 id={id + '-title'} className="mb-5 text-card-title font-bold">
          {title}
        </h2>
        {children}
      </Card>
    </section>
  );
}

function ControlsSample() {
  const [action, setAction] = useState('');

  return (
    <SampleSection id="controles" title="Controles">
      <div className="grid gap-6 md:grid-cols-2">
        <div className="grid min-w-0 content-start gap-4">
          <h3 className="text-copy font-bold">Botões</h3>
          <div className="flex flex-wrap items-center gap-3">
            <Button onClick={() => setAction('Ação primária acionada.')}>
              <Plus aria-hidden="true" /> Adicionar
            </Button>
            <Button
              variant="secondary"
              onClick={() => setAction('Ação secundária acionada.')}
            >
              Cancelar
            </Button>
            <Button
              size="small"
              onClick={() => setAction('Ação pequena acionada.')}
            >
              Pequeno
            </Button>
            <Button variant="secondary" size="small" disabled>
              Desabilitado
            </Button>
            <Button loading>Processando</Button>
            <Button
              variant="icon"
              size="square"
              aria-label="Editar exemplo"
              onClick={() => setAction('Editar exemplo acionado.')}
            >
              <Pencil aria-hidden="true" />
            </Button>
            <Button
              variant="icon-destructive"
              size="square"
              aria-label="Excluir exemplo"
              onClick={() => setAction('Excluir exemplo acionado.')}
            >
              <Trash2 aria-hidden="true" />
            </Button>
            <Button variant="secondary" size="small" asChild>
              <a href="#tipografia">Ver tipografia</a>
            </Button>
          </div>
          <p role="status" className="min-h-5 text-label text-muted-foreground">
            {action}
          </p>
          <Separator />
          <div className="flex flex-wrap items-center gap-2">
            <Checkbox id="gallery-remember" />
            <Label htmlFor="gallery-remember">Lembrar-me</Label>
          </div>
          <div className="grid gap-2">
            <Label htmlFor="gallery-example-choice">Opções de exemplo</Label>
            <Select>
              <SelectTrigger id="gallery-example-choice">
                <SelectValue placeholder="Selecione uma opção" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="one">Opção 1</SelectItem>
                <SelectItem value="two">Opção 2</SelectItem>
                <SelectItem value="three">Opção 3</SelectItem>
              </SelectContent>
            </Select>
          </div>
        </div>
        <div className="grid min-w-0 content-start gap-4">
          <h3 className="text-copy font-bold">Campos</h3>
          <div className="grid gap-2">
            <Label htmlFor="gallery-native-input">Nome</Label>
            <Input id="gallery-native-input" placeholder="Digite um nome" />
          </div>
          <Field
            label="E-mail"
            icon={<Mail />}
            type="email"
            placeholder="mail@exemplo.com"
          />
          <PasswordField
            label="Senha"
            icon={<LockKeyhole />}
            help="Use pelo menos oito caracteres."
            autoComplete="new-password"
          />
          <Field
            label="Exemplo com erro"
            defaultValue="incompleto"
            error="Informe um valor válido."
          />
          <Field
            label="Campo desabilitado"
            defaultValue="Valor preenchido"
            disabled
          />
        </div>
      </div>
    </SampleSection>
  );
}

function DialogFeedbackSample() {
  const [retryCount, setRetryCount] = useState(0);

  return (
    <SampleSection id="dialogo-feedback" title="Diálogo e feedback">
      <div className="grid gap-4 sm:grid-cols-2">
        <Card className="grid content-start justify-items-start gap-4 p-4">
          <h3 className="text-copy font-bold">Diálogo</h3>
          <Dialog>
            <DialogTrigger asChild>
              <Button>Abrir diálogo de exemplo</Button>
            </DialogTrigger>
            <DialogContent
              title="Diálogo de exemplo"
              description="Confira foco, fechamento e tamanho da janela."
            >
              <DialogClose asChild>
                <Button variant="secondary">Concluir demonstração</Button>
              </DialogClose>
            </DialogContent>
          </Dialog>
        </Card>
        <Card className="grid gap-4 p-4">
          <h3 className="text-copy font-bold">Estados da interface</h3>
          <FeedbackState state="empty" message="Nenhum item para exibir." />
          <FeedbackState state="loading" message="Carregando itens…" />
          <FeedbackState
            state="error"
            message="Não foi possível carregar os itens."
            onRetry={() => setRetryCount((count) => count + 1)}
          />
          {retryCount > 0 && (
            <p role="status" className="text-caption text-muted-foreground">
              Tentativas na demonstração: {retryCount}
            </p>
          )}
        </Card>
      </div>
    </SampleSection>
  );
}

export default function DesignSystemPage() {
  return (
    <main className="mx-auto grid w-full max-w-7xl gap-6 px-4 py-6 sm:px-6 lg:px-12 lg:py-8">
      <header className="grid gap-4 rounded-surface border border-border bg-card p-4 sm:p-6">
        <div className="flex items-center justify-between gap-3">
          <BrandLogo variant="full" src="/__financy-brand/Logo.png" />
          <BrandLogo
            variant="icon"
            src="/__financy-brand/Logo_Icon.png"
            decorative
          />
        </div>
        <div>
          <h1 className="text-page-title font-bold">Design System Financy</h1>
          <p className="mt-1 text-label text-muted-foreground">
            Demonstração visual para homologação local.
          </p>
        </div>
        <nav
          aria-label="Seções da galeria"
          className="flex flex-wrap gap-x-5 gap-y-2"
        >
          {navigation.map(([id, label]) => (
            <a
              key={id}
              href={'#' + id}
              className="rounded-sm text-label font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
            >
              {label}
            </a>
          ))}
        </nav>
      </header>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <SampleSection id="cores" title="Paleta de cores">
          <ul className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {palette.map((token) => (
              <li key={token} className="min-w-0">
                <div
                  aria-hidden="true"
                  className="h-7 rounded-control border border-border"
                  style={{ backgroundColor: 'var(--' + token + ')' }}
                />
                <span className="mt-1 block text-caption text-muted-foreground">
                  {token}
                </span>
              </li>
            ))}
          </ul>
          <Separator className="my-4" />
          <ul className="grid gap-x-4 gap-y-2 sm:grid-cols-2">
            {CATEGORY_COLORS.map((color) => (
              <li
                className="grid grid-cols-[4rem_1fr_1fr_1fr] items-center gap-1"
                key={color}
              >
                <span className="text-caption text-muted-foreground">
                  {colorLabels[color]}
                </span>
                {['dark', 'base', 'light'].map((tone) => (
                  <span
                    key={tone}
                    aria-label={tone}
                    role="img"
                    className="h-5 rounded-sm"
                    style={{
                      backgroundColor:
                        'var(--category-' + color + '-' + tone + ')',
                    }}
                  />
                ))}
              </li>
            ))}
          </ul>
        </SampleSection>

        <SampleSection id="tipografia" title="Tipografia">
          <ul className="grid gap-3">
            <li className="text-amount font-bold">Valor em destaque</li>
            <li className="text-page-title font-bold">Título de página</li>
            <li className="text-card-title font-bold">Título de card</li>
            <li className="text-copy">Texto de conteúdo</li>
            <li className="text-label font-medium">Rótulo de controle</li>
            <li className="text-caption text-muted-foreground">
              Texto de apoio
            </li>
          </ul>
        </SampleSection>
      </div>

      <ControlsSample />

      <SampleSection id="categorias" title="Categorias e indicadores">
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <Badge>Neutro</Badge>
          {CATEGORY_COLORS.map((color) => (
            <CategoryTag key={color} color={color}>
              {colorLabels[color]}
            </CategoryTag>
          ))}
        </div>
        <div className="mb-4 flex flex-wrap items-center gap-4">
          <Avatar initials="CF" label="Conta de exemplo" />
          <Avatar
            initials="CF"
            label="Conta de exemplo, avatar grande"
            size="large"
          />
          <TransactionIndicator type="INCOME" />
          <TransactionIndicator type="EXPENSE" />
        </div>
        <Separator className="my-4" />
        <ul
          aria-label="Ícones Lucide de categorias"
          className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-8"
        >
          {CATEGORY_ICONS.map((name) => {
            const Icon = categoryIconComponents[name];
            return (
              <li
                key={name}
                className="flex min-w-0 flex-col items-center gap-2 rounded-control border border-border p-2 text-center"
              >
                <Icon aria-hidden="true" className="size-6" />
                <span className="text-caption wrap-anywhere text-muted-foreground">
                  {name}
                </span>
              </li>
            );
          })}
        </ul>
        <div
          className="mt-4 flex flex-wrap gap-3"
          aria-label="Exemplos de fundos para ícone"
        >
          {CATEGORY_COLORS.map((color) => (
            <CategoryIconTile
              key={color}
              color={color}
              icon="briefcase-business"
            />
          ))}
        </div>
      </SampleSection>

      <DialogFeedbackSample />
    </main>
  );
}
