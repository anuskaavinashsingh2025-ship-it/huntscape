'use client';

import { useState } from 'react';
import { Eye, EyeOff } from 'lucide-react';

interface PasswordInputProps {
  name: string;
  required?: boolean;
  placeholder?: string;
  className?: string;
  autoComplete?: string;
}

/**
 * Password field with an inline show/hide toggle.
 * The value stays in the native input only — the toggle merely flips the input
 * `type`. Nothing is stored, logged, or exposed. Authentication/validation are
 * unchanged: the field still submits under the same `name`.
 */
export default function PasswordInput({
  name,
  required,
  placeholder,
  className = '',
  autoComplete,
}: PasswordInputProps) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <input
        type={visible ? 'text' : 'password'}
        name={name}
        required={required}
        placeholder={placeholder}
        autoComplete={autoComplete}
        className={`${className} pr-11`}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-pressed={visible}
        title={visible ? 'Hide password' : 'Show password'}
        className="absolute inset-y-0 right-0 flex items-center px-3.5 text-gray-500 hover:text-cyan transition-colors cursor-pointer focus:outline-none"
      >
        {visible ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
      </button>
    </div>
  );
}
