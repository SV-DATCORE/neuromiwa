import type { ReactNode } from 'react';

// Signature de l'agence : seul le nom est cliquable, jamais coupé ni souligné.
export function Signature(): ReactNode {
  return (
    <p className="signature">
      Powered by <a href="https://svdatcore.com" target="_blank" rel="noopener">SV{'\u00a0'}DATCORE</a>
    </p>
  );
}
