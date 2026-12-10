import {WifiOff} from 'lucide-react';
import React from 'react';
import {useOnlineStatus} from '../hooks/useOnlineStatus';
import {TranslationPack} from '../i18n/translations';

interface OfflineIndicatorProps {
  t: TranslationPack;
}

export const OfflineIndicator: React.FC<OfflineIndicatorProps> = ({t}) => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-4 left-4 z-50 flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-medium text-amber-900 shadow-sm"
    >
      <WifiOff className="w-3.5 h-3.5 text-amber-700" aria-hidden="true" />
      <span>{t.offlineBanner}</span>
    </div>
  );
};
