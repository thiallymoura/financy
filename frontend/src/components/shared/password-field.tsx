import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';

import { cn } from '@/lib/utils';
import { Tooltip } from '@/components/ui/tooltip';

import { Field, type FieldProps } from './field';

export function PasswordField(props: Omit<FieldProps, 'type' | 'trailing'>) {
  const [visible, setVisible] = useState(false);
  const action = visible ? 'Ocultar senha' : 'Mostrar senha';

  return (
    <Field
      {...props}
      type={visible ? 'text' : 'password'}
      trailing={
        <Tooltip label={action}>
          <button
            type="button"
            aria-label={action}
            onClick={() => setVisible(!visible)}
            disabled={props.disabled}
            className={cn(
              'inline-flex size-icon-control items-center justify-center rounded-control text-gray-700',
              'hover:bg-secondary-hover focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50',
            )}
          >
            {visible ? (
              <EyeOff aria-hidden="true" className="size-4" />
            ) : (
              <Eye aria-hidden="true" className="size-4" />
            )}
          </button>
        </Tooltip>
      }
    />
  );
}
