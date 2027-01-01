import React from 'react';
import { CheckCircle2, Download, MoreVertical, Share, Smartphone } from 'lucide-react';
import { usePwaInstall } from '../../hooks/usePwaInstall';
import { useAppStore } from '../../store/useAppStore';
import { Button, Modal } from '../ui';
import { SoleilLogo } from './SoleilLogo';

export const InstallAppModal: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const { canPromptNative, isInstalled, isIOS, promptInstall } = usePwaInstall();
  const pushToast = useAppStore((s) => s.pushToast);

  const handleInstall = async () => {
    const outcome = await promptInstall();
    if (outcome === 'accepted') {
      pushToast({ message: 'SOLEIL installed! Launch it from your home screen.', tone: 'success' });
      onClose();
    } else if (outcome === 'dismissed') {
      pushToast({ message: 'Install cancelled — you can add it anytime.' });
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Install SOLEIL App"
      subtitle="Add a fast full-screen shortcut to your phone or desktop."
      width="sm"
    >
      <div className="space-y-5">
        <div className="flex items-center gap-3.5 p-4 rounded-2xl bg-[var(--surface-2)]">
          <SoleilLogo size={42} showWordmark={false} />
          <div>
            <p className="font-editorial text-lg font-semibold leading-tight text-[var(--text)]">SOLEIL</p>
            <p className="text-xs text-[var(--text-muted)]">App-like full screen · Offline ready · Instant launch</p>
          </div>
        </div>

        {isInstalled ? (
          <div className="flex items-center gap-3 p-4 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] text-sm font-medium">
            <CheckCircle2 className="w-5 h-5 shrink-0" />
            <span>SOLEIL is already installed on this device!</span>
          </div>
        ) : canPromptNative ? (
          <Button variant="primary" size="lg" className="w-full" onClick={handleInstall}>
            <Download className="w-4 h-4" />
            Install SOLEIL Now
          </Button>
        ) : isIOS ? (
          <div className="space-y-3 text-xs text-[var(--text-secondary)] leading-relaxed">
            <p className="font-semibold text-[var(--text)] flex items-center gap-1.5">
              <Smartphone className="w-4 h-4 text-[var(--accent)]" /> How to add on iPhone / iPad (Safari):
            </p>
            <ol className="space-y-2 list-decimal list-inside bg-[var(--surface-2)]/70 p-4 rounded-2xl">
              <li>
                Tap the <strong className="inline-flex items-center gap-0.5 text-[var(--text)]"><Share className="w-3.5 h-3.5" /> Share</strong> button at the bottom of Safari.
              </li>
              <li>Scroll down and tap <strong className="text-[var(--text)]">“Add to Home Screen”</strong>.</li>
              <li>Tap <strong className="text-[var(--text)]">Add</strong> in the top-right corner — done!</li>
            </ol>
          </div>
        ) : (
          <div className="space-y-3 text-xs text-[var(--text-secondary)] leading-relaxed">
            <p className="font-semibold text-[var(--text)] flex items-center gap-1.5">
              <Download className="w-4 h-4 text-[var(--accent)]" /> How to install on Chrome / Edge / Android:
            </p>
            <ol className="space-y-2 list-decimal list-inside bg-[var(--surface-2)]/70 p-4 rounded-2xl">
              <li>
                Tap the browser menu <strong className="inline-flex items-center gap-0.5 text-[var(--text)]"><MoreVertical className="w-3.5 h-3.5" /></strong> (or install icon in the address bar).
              </li>
              <li>Choose <strong className="text-[var(--text)]">“Install SOLEIL”</strong> or <strong className="text-[var(--text)]">“Add to Home screen”</strong>.</li>
              <li>Confirm — SOLEIL opens like a native app without browser bars!</li>
            </ol>
          </div>
        )}
      </div>
    </Modal>
  );
};
