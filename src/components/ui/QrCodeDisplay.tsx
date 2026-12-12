import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface QrCodeDisplayProps {
  value: string;
  size?: number;
  className?: string;
}

export const QrCodeDisplay: React.FC<QrCodeDisplayProps> = ({
  value,
  size = 180,
  className = '',
}) => {
  const [dataUrl, setDataUrl] = useState<string>('');

  useEffect(() => {
    let mounted = true;
    QRCode.toDataURL(value, {
      width: size * 2,
      margin: 2,
      color: {
        dark: '#080B14',
        light: '#F8FAFC',
      },
      errorCorrectionLevel: 'M',
    })
      .then((url) => {
        if (mounted) setDataUrl(url);
      })
      .catch(() => {
        if (mounted) setDataUrl('');
      });
    return () => {
      mounted = false;
    };
  }, [value, size]);

  if (!dataUrl) {
    return (
      <div
        style={{ width: size, height: size }}
        className={`animate-pulse rounded-xl bg-white/10 ${className}`}
      />
    );
  }

  return (
    <img
      src={dataUrl}
      alt="EVENTRA Digital QR Ticket"
      width={size}
      height={size}
      className={`rounded-xl border border-white/15 bg-[#F8FAFC] p-1.5 shadow-lg ${className}`}
    />
  );
};
