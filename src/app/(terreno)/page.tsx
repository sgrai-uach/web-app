'use client';

import React, { useEffect } from 'react';
import { useAuth } from '@/context/AuthContext';
import { UNIFIED_LOGIN_PATH } from '@/proxy';
import { TerrenoWelcomeBanner } from '@/components/terreno/TerrenoWelcomeBanner';
import { TerrenoSyncCompactCard } from '@/components/terreno/TerrenoSyncCompactCard';
import { TerrenoResumenOperativo } from '@/components/terreno/TerrenoResumenOperativo';
import { TerrenoMisionesPendientes } from '@/components/terreno/TerrenoMisionesPendientes';
import { TerrenoSiguienteMision } from '@/components/terreno/TerrenoSiguienteMision';
import { PWAInstallBanner } from '@/components/pwa/PWAInstallBanner';

export default function TerrenoHomePage() {
  const { autenticado, cargando } = useAuth();

  useEffect(() => {
    if (cargando) return;

    if (!autenticado) {
      const esRutaTerreno =
        typeof window !== 'undefined' &&
        window.location.pathname.startsWith('/terreno');
      const baseLogin = esRutaTerreno ? '/terreno/login' : UNIFIED_LOGIN_PATH;
      const destino = `${baseLogin}?returnUrl=${encodeURIComponent('/terreno')}`;
      try {
        if (typeof window !== 'undefined' && window.location) {
          const destinoUrl = new URL(destino, window.location.origin).toString();
          window.location.assign(destinoUrl);
        }
      } catch {
        // Ignorado en pruebas unitarias
      }
    }
  }, [autenticado, cargando]);

  if (cargando || !autenticado) {
    return (
      <div
        style={{
          padding: 'var(--space-6, 24px)',
          textAlign: 'center',
          color: 'var(--color-text-muted, #5F676E)',
        }}
      >
        {cargando
          ? 'Cargando plataforma operativa de terreno...'
          : 'Redirigiendo al inicio de sesión...'}
      </div>
    );
  }

  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 'var(--space-5, 20px)',
        width: '100%',
      }}
    >
      <TerrenoWelcomeBanner />
      <TerrenoSyncCompactCard />
      <PWAInstallBanner />
      <TerrenoResumenOperativo />
      <TerrenoMisionesPendientes />
      <TerrenoSiguienteMision />
    </div>
  );
}
