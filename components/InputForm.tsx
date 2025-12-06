import React from 'react';

interface InputFormProps {
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}

export const InputForm: React.FC<InputFormProps> = ({ value, onChange, disabled }) => {
  return (
    <div className="relative">
      <textarea
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled}
        placeholder={`abundant
precede
attribute one's failure {to} bad luck
[count]
(subjective)`}
        className="w-full h-80 p-4 bg-gray-800 border border-gray-700 rounded-lg focus:ring-2 focus:ring-indigo-500 focus:border-indigo-500 resize-none font-mono text-sm leading-relaxed text-gray-100 transition-colors disabled:opacity-50 disabled:bg-gray-900 placeholder-gray-500"
      />
      <div className="absolute bottom-3 right-3 text-xs text-gray-500 pointer-events-none">
        {value.split('\n').filter(line => line.trim().length > 0).length} 単語
      </div>
    </div>
  );
};