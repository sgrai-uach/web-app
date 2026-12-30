'use client';

import React, { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { LogIn, Eye, EyeOff } from 'lucide-react';
import { useAuth } from '@/context/AuthContext';
import { Button } from '@/components/ui/Button';
import { Heading } from '@/components/ui/Heading';
import { Input } from '@/components/ui/Input';
import { MunicipalBrand } from '@/components/common/MunicipalBrand';
import {
  validarRutChileno,
  formatearRut,
  formatearIdentificadorLoginEnVivo,
  normalizarRut,
} from '@/lib/validations/rut';
import { UNIFIED_LOGIN_PATH } from '@/proxy';
import { esReturnUrlSeguro } from '@/lib/utils/jwtVerifyEdge';
import styles from './LoginPage.module.css';

function resolverRutaDestinoTerreno(urlRetorno: string | null | undefined): string {
  if (!urlRetorno) return '/';
  const esRaizTerreno =
    urlRetorno === '/terreno' || urlRetorno.startsWith('/terreno?');
  const esSubrutaTerreno = esReturnUrlSeguro(urlRetorno, '/terreno/');

  if (
    (esRaizTerreno && esReturnUrlSeguro(urlRetorno, '/terreno')) ||
    (esSubrutaTerreno && !urlRetorno.startsWith('/terreno/login'))
  ) {
    const sinPrefijo = urlRetorno.replace(/^\/terreno/, '');
    if (sinPrefijo.startsWith('//')) {
      return '/';
    }
    if (!sinPrefijo || sinPrefijo.startsWith('?')) {
      return `/${sinPrefijo}`;
    }
    return sinPrefijo;
  }

  return '/';
}

export default function LoginRedirectPage() {
  const router = useRouter();
  const { autenticado, usuario, cargando, login } = useAuth();

  const [identificador, setIdentificador] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const [procesando, setProcesando] = useState(false);

  const esEntornoStandaloneTerreno =
    typeof window !== 'undefined' &&
    (window.location.port === '7001' ||
      window.location.pathname.startsWith('/terreno'));

  const searchParams =
    typeof window !== 'undefined'
      ? new URLSearchParams(window.location.search)
      : null;
  const motivo = searchParams?.get('motivo');
  const returnUrl = searchParams?.get('returnUrl');

  useEffect(() => {
    if (cargando) return;

    if (autenticado && usuario) {
      router.push(resolverRutaDestinoTerreno(returnUrl));
      return;
    }

    if (!esEntornoStandaloneTerreno) {
      const destino = `${UNIFIED_LOGIN_PATH}?returnUrl=${encodeURIComponent('/terreno')}`;
      router.push(destino);
    }
  }, [autenticado, usuario, cargando, router, esEntornoStandaloneTerreno, returnUrl]);

  const handleIdentificadorBlur = () => {
    const trimmed = identificador.trim();
    if (trimmed && !trimmed.includes('@') && /^[0-9kK.-]+$/.test(trimmed)) {
      setIdentificador(formatearRut(trimmed, true));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if ( typeof login !== 'function') return;
    setErrorLocal(null);

    const limpio = identificador.trim();
    if (!limpio) {
      setErrorLocal('Ingrese su RUT o correo electrónico.');
      return;
    }

    if (!password) {
      setErrorLocal('Ingrese su contraseña de acceso.');
      return;
    }

    const esEmail = limpio.includes('@');
    let identificadorFinal = limpio;

    if (!esEmail) {
      if (!validarRutChileno(limpio)) {
        setErrorLocal('El formato de RUT ingresado no es válido (ej: 12.345.678-5).');
        return;
      }
      identificadorFinal = normalizarRut(limpio);
    }

    setProcesando(true);
    try {
      await login({ identificador: identificadorFinal, password });
      router.push(resolverRutaDestinoTerreno(returnUrl));
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Credenciales inválidas o problema de conectividad con la central.';
      setErrorLocal(msg);
    } finally {
      setProcesando(false);
    }
  };

  return (
    <div className={styles.container}>
      <main className={styles.mainContent}>
        <div className={styles.card}>
          <div className={styles.cardHeaderBanner}>
            <MunicipalBrand variant="vertical-white" size="xs" />
            <div className={styles.brandTextGroup}>
              <span className={styles.brandTitle}>SGRAI</span>
              <span className={styles.brandDivider}>|</span>
              <span className={styles.brandSubtitle}>DGRD VALDIVIA</span>
            </div>
          </div>
          <div className={styles.cardBody}>
            <Heading
              as="h1"
              variant="h2"
              color="teal-dark"
              noMargin
              className={styles.title}
            >
              Inicio de Sesión
            </Heading>
            <p className={styles.subtitle} role="status">
              {esEntornoStandaloneTerreno
                ? 'Ingrese sus credenciales de Patrulla Verificadora o Delegado de Cuadrilla para continuar.'
                : 'Redirigiendo al portal de autenticación institucional... Ingrese sus credenciales de terreno para continuar.'}
            </p>

            {motivo === 'sesion_expirada' && (
              <div className={styles.infoBanner} role="status">
                Su sesión ha expirado o no es válida. Ingrese sus credenciales nuevamente.
              </div>
            )}

            {motivo === 'rol_no_terreno' && (
              <div className={styles.infoBanner} role="status">
                Tiene una sesión activa con un rol de oficina. Inicie sesión con credenciales de terreno para continuar, o{' '}
                <a href="/gestion" className={styles.infoBannerLink}>
                  volver al Portal de Gestión
                </a>
                .
              </div>
            )}

            {errorLocal && (
              <div className={styles.errorMessage} role="alert">
                {errorLocal}
              </div>
            )}

            <form className={styles.form} onSubmit={handleSubmit} noValidate>
              <Input
                id="identificador-input"
                label="Identificador"
                placeholder="Correo o RUT con dígito verificador"
                value={identificador}
                onChange={(e) => {
                  setIdentificador(formatearIdentificadorLoginEnVivo(e.target.value));
                  if (errorLocal) setErrorLocal(null);
                }}
                onBlur={handleIdentificadorBlur}
                disabled={procesando || cargando}
                requiredIndicator
                autoComplete="username"
              />

              <Input
                id="password-input"
                type={showPassword ? 'text' : 'password'}
                label="Contraseña"
                placeholder="••••••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                disabled={procesando || cargando}
                requiredIndicator
                autoComplete="current-password"
                rightElement={
                  <button
                    type="button"
                    className={styles.togglePasswordBtn}
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={
                      showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'
                    }
                    disabled={procesando || cargando}
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                }
              />

              <Button
                type="submit"
                variant="primary"
                size="md"
                fullWidth
                loading={procesando || cargando}
                icon={<LogIn size={20} />}
              >
                Ingresar al Sistema
              </Button>
            </form>
          </div>
        </div>
      </main>
    </div>
  );
}
