import React from 'react';
import { CheckCircle2, Copy, Download, ExternalLink, MoreVertical, Share, Smartphone } from 'lucide-react';
import { usePwaInstall } from '../../hooks/usePwaInstall';
import { downloadTextFile } from '../../lib/export';
import { useAppStore } from '../../store/useAppStore';
import { Button, Modal } from '../ui';
import { SoleilLogo } from './SoleilLogo';

export const InstallAppModal: React.FC<{ open: boolean; onClose: () => void }> = ({ open, onClose }) => {
  const { canPromptNative, isInstalled, isIOS, promptInstall } = usePwaInstall();
  const pushToast = useAppStore((s) => s.pushToast);

  const appUrl = typeof window !== 'undefined' ? window.location.origin : 'https://soleil.app';

  const handleInstall = async () => {
    const outcome = await promptInstall();
    if (outcome === 'accepted') {
      pushToast({ message: 'SOLEIL installed! Launch it from your home screen.', tone: 'success' });
      onClose();
    } else if (outcome === 'dismissed') {
      pushToast({ message: 'Install cancelled — you can add it anytime.' });
    }
  };

  const downloadWindowsShortcut = () => {
    const content = `[InternetShortcut]\r\nURL=${appUrl}/\r\nIconIndex=0\r\n`;
    downloadTextFile('SOLEIL.url', content, 'application/octet-stream');
    pushToast({ message: 'SOLEIL.url shortcut downloaded — move it to your Desktop!', tone: 'success' });
  };

  const downloadMacShortcut = () => {
    const content = `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0"><dict><key>URL</key><string>${appUrl}/</string></dict></plist>`;
    downloadTextFile('SOLEIL.webloc', content, 'application/octet-stream');
    pushToast({ message: 'SOLEIL.webloc shortcut downloaded!', tone: 'success' });
  };

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${appUrl}/`);
      pushToast({ message: 'Web shortcut URL copied!', tone: 'success' });
    } catch {
      pushToast({ message: appUrl });
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Install App & Web Shortcut"
      subtitle="Create a 1-click desktop/mobile shortcut to open SOLEIL instantly."
      width="sm"
    >
      <div className="space-y-5">
        <div className="flex items-center gap-3.5 p-4 rounded-2xl bg-[var(--surface-2)]">
          <SoleilLogo size={42} showWordmark={false} />
          <div className="min-w-0">
            <p className="font-editorial text-lg font-semibold leading-tight text-[var(--text)]">SOLEIL</p>
            <p className="text-[11px] text-[var(--text-muted)] truncate">{appUrl}</p>
          </div>
        </div>

        {/* 1-Click Web Shortcut Downloads */}
        <div className="space-y-2">
          <p className="text-xs font-semibold text-[var(--text-secondary)]">Download Web Shortcut</p>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="primary" size="md" onClick={downloadWindowsShortcut}>
              <ExternalLink className="w-3.5 h-3.5" /> Windows (.url)
            </Button>
            <Button variant="secondary" size="md" onClick={downloadMacShortcut}>
              <ExternalLink className="w-3.5 h-3.5" /> Mac (.webloc)
            </Button>
          </div>
          <Button variant="outline" size="sm" className="w-full" onClick={copyLink}>
            <Copy className="w-3.5 h-3.5" /> Copy App Link
          </Button>
        </div>

        {/* Native PWA Install */}
        <div className="pt-3 border-t border-[var(--border-subtle)] space-y-3">
          <p className="text-xs font-semibold text-[var(--text-secondary)]">Install as Full-Screen App (PWA)</p>
          {isInstalled ? (
            <div className="flex items-center gap-3 p-3.5 rounded-2xl bg-[var(--accent-soft)] text-[var(--accent)] text-xs font-medium">
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>Already installed on this device!</span>
            </div>
          ) : canPromptNative ? (
            <Button variant="secondary" size="lg" className="w-full" onClick={handleInstall}>
              <Download className="w-4 h-4" />
              Install Full-Screen App
            </Button>
          ) : isIOS ? (
            <ol className="space-y-1.5 list-decimal list-inside bg-[var(--surface-2)]/70 p-3.5 rounded-2xl text-xs text-[var(--text-secondary)]">
              <li>
                Tap <strong className="inline-flex items-center gap-0.5 text-[var(--text)]"><Share className="w-3 h-3" /> Share</strong> in Safari.
              </li>
              <li>Tap <strong className="text-[var(--text)]">“Add to Home Screen”</strong> → <strong className="text-[var(--text)]">Add</strong>.</li>
            </ol>
          ) : (
            <p className="text-xs text-[var(--text-muted)] bg-[var(--surface-2)]/70 p-3.5 rounded-2xl leading-relaxed flex items-start gap-2">
              <Smartphone className="w-4 h-4 shrink-0 mt-0.5 text-[var(--accent)]" />
              <span>
                In Chrome/Edge, click <MoreVertical className="w-3 h-3 inline" /> → <strong>“Cast, save, and share”</strong> → <strong>“Install page as app…”</strong> (or create shortcut).
              </span>
            </p>
          )}
        </div>
      </div>
    </Modal>
  );
};
