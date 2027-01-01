import React, { useState } from 'react';
import { Fingerprint, Lock, Shield } from 'lucide-react';
import { triggerBiometricCheck, verifyPin } from '../../lib/crypto';
import { Button, Input } from '../ui';
import { SoleilLogo } from './SoleilLogo';

export const LockScreen: React.FC<{
  title?: string;
  subtitle?: string;
  pinHash: string;
  biometricEnabled?: boolean;
  onUnlock: () => void;
  inline?: boolean;
}> = ({
  title = 'SOLEIL is locked',
  subtitle = 'Enter your privacy PIN to continue.',
  pinHash,
  biometricEnabled,
  onUnlock,
  inline = false,
}) => {
  const [pin, setPin] = useState('');
  const [error, setError] = useState('');
  const [checking, setChecking] = useState(false);

  const handleVerify = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setChecking(true);
    const ok = await verifyPin(pin, pinHash);
    setChecking(false);
    if (ok) {
      setPin('');
      onUnlock();
    } else {
      setError('Incorrect PIN. Please try again.');
    }
  };

  const handleBiometric = async () => {
    setError('');
    const res = await triggerBiometricCheck();
    if (res.ok) onUnlock();
    else setError(res.reason ?? 'Biometric verification unavailable.');
  };

  const content = (
    <div className="w-full max-w-sm text-center space-y-6 p-8 rounded-3xl bg-[var(--surface)] border border-[var(--border)] shadow-[var(--shadow-lg)]">
      <div className="flex flex-col items-center gap-3">
        {inline ? (
          <div className="w-12 h-12 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] flex items-center justify-center">
            <Shield className="w-5 h-5" />
          </div>
        ) : (
          <SoleilLogo size={40} showWordmark={false} />
        )}
        <div>
          <h2 className="font-editorial text-2xl font-medium text-[var(--text)]">{title}</h2>
          <p className="text-xs text-[var(--text-muted)] mt-1">{subtitle}</p>
        </div>
      </div>

      <form onSubmit={handleVerify} className="space-y-3">
        <Input
          type="password"
          inputMode="numeric"
          value={pin}
          onChange={(e) => setPin(e.target.value)}
          placeholder="Enter PIN"
          className="text-center tracking-[0.4em] text-lg h-12"
          autoFocus
        />
        {error && <p className="text-xs text-[var(--danger)]">{error}</p>}
        <Button type="submit" variant="primary" size="lg" className="w-full" disabled={checking || pin.length < 4}>
          <Lock className="w-4 h-4" />
          {checking ? 'Verifying…' : 'Unlock'}
        </Button>
      </form>

      {biometricEnabled && (
        <Button variant="outline" size="md" className="w-full" onClick={handleBiometric}>
          <Fingerprint className="w-4 h-4" />
          Unlock with biometrics
        </Button>
      )}
    </div>
  );

  if (inline) {
    return <div className="flex items-center justify-center py-16 px-4">{content}</div>;
  }

  return (
    <div className="fixed inset-0 z-[100] bg-[var(--bg)]/95 backdrop-blur-md flex items-center justify-center p-4">
      {content}
    </div>
  );
};
