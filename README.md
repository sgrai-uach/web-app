# SGRAI — App Terreno (PWA)

Cliente de presentación para **personal operativo en terreno** del **Sistema de Gestión de Recursos para Atención de Incidentes (SGRAI)** de la Dirección de Gestión de Riesgos de Desastres de la Municipalidad de Valdivia.

Este cliente atiende exclusivamente a los roles de **Patrulla Verificadora**, **Capataz de Cuadrilla** y **Brigadista**, proporcionando capacidades nativas de geolocalización (GPS), captura de evidencia fotográfica (Cámara), alertas en tiempo real y soporte **offline-first** para operar en zonas de catástrofe sin cobertura de red.

---

## Stack Tecnológico

| Componente | Tecnología |
|---|---|
| Framework | Next.js 16 (React 19) con TypeScript y App Router |
| Arquitectura | Progressive Web App (PWA) con Service Worker y Web App Manifest |
| Persistencia Offline | IndexedDB (`idb`) para colas locales de mutación |
| Estilos | Vanilla CSS con CSS Modules y tokens de diseño municipales planos |
| Iconografía | Lucide Icons (`lucide-react`) — Prohibido el uso de emojis |
| Tiempo Real | Socket.io Client (`socket.io-client`) |
| Cliente API | `openapi-fetch` con tipos autogenerados |
| Pruebas Unitarias | Vitest con React Testing Library y JSDOM |
| Contenedores | Docker (multi-stage) servido tras Caddy On-Premise |

---

## Estructura del Proyecto

```
web-app/
├── src/
│   ├── app/                 # Rutas y layouts (App Router de Next.js)
│   │   ├── manifest.ts      # Manifiesto oficial PWA
│   │   ├── layout.tsx       # Envoltorio con Noto Sans y ToastProvider
│   │   └── globals.css      # Reset y estilos globales
│   ├── components/          # Componentes React reutilizables
│   │   ├── ui/              # Componentes base planos (Button, Heading, Input, etc.)
│   │   └── terreno/         # Componentes específicos de patrulla y cuadrilla
│   ├── context/             # Proveedores globales de sesión (AuthContext)
│   ├── hooks/               # Custom hooks (conectividad, telemetría, GPS)
│   ├── lib/                 # Cliente API tipado y utilidades seguras
│   ├── services/            # Cola local IndexedDB (Outbox) y sincronización
│   ├── styles/              # Tokens de diseño institucionales (tokens.css)
│   ├── test/                # Configuración y mocks para Vitest (setup.ts)
│   └── types/               # Tipos generados desde OpenAPI (api-generated.d.ts)
├── public/
│   ├── sw.js                # Service Worker para caché y sincronización diferida
│   └── favicon.*, *.png     # Iconos institucionales PWA
├── docs/
│   ├── architecture/        # Guía técnica de arquitectura offline-first
│   ├── design/              # Tokens de diseño y catálogo de componentes
│   ├── api/                 # Contratos de endpoints y eventos WebSocket
│   ├── qa/                  # Matrices de pruebas IEEE 829
│   └── manuals/             # Manuales de usuario por historia (H<n>-<slug>.md)
├── AGENTS.md                # Directrices estrictas para agentes de IA
├── CLAUDE.md                # Referencias de contexto para asistentes
├── GEMINI.md                # Guía maestra arquitectónica de la PWA
└── package.json             # Dependencias y scripts del proyecto
```

---

## Desarrollo Local

### Requisitos Previos

- Node.js >= 24
- npm >= 12
- Instancia activa de `sgrai-api` (por defecto en puerto `4001`)

### Instalación

```bash
npm install
```

### Variables de Entorno

Copiar el archivo de ejemplo y configurar `JWT_SECRET` (obligatorio, debe ser **exactamente el mismo** valor que en `api/.env` y `web/.env`):

```bash
cp .env.example .env
```

| Variable | Descripción | Valor por Defecto Local |
|---|---|---|
| `NEXT_PUBLIC_API_URL` | URL base de la API REST (`sgrai-api`) | `http://localhost:4001` |
| `NEXT_PUBLIC_SOCKET_URL` | URL del servidor Socket.io | `http://localhost:4001` |
| `INTERNAL_API_URL` | Destino de los rewrites en host (`docker-compose.yml` usa `http://grupo1_backend:4001`) | `http://localhost:4001` |
| `JWT_SECRET` | Secreto HMAC-SHA256 compartido en servidor (`proxy.ts`) | *(Obligatorio, vacío por defecto)* |
| `NEXT_PUBLIC_LOGIN_URL` | Ruta de login unificado | `/login` |
| `PUBLIC_APP_ORIGIN` | Origen público esperado en producción | *(Opcional local)* |
| `ALLOWED_HOSTS` | Lista blanca de `Host` permitidos en proxy | *(Opcional local)* |

> [!IMPORTANT]
> **Requisito de HTTPS para Geolocation y Cámara:**
> Los navegadores modernos exigen un contexto seguro (`HTTPS` o `localhost`) para permitir el acceso al GPS y la cámara del dispositivo móvil. En entorno de desarrollo para pruebas móviles en red local, se recomienda acceder a través del reverse proxy Caddy configurado con certificados locales.

### Scripts Disponibles

```bash
# Iniciar servidor de desarrollo en http://localhost:7001
npm run dev

# Ejecutar la suite de pruebas unitarias y de componentes con Vitest
npm test

# Ejecutar pruebas en modo observador (watch)
npm run test:watch

# Validar reglas de linter
npm run lint

# Regenerar tipos TypeScript desde el spec OpenAPI de sgrai-api
npm run api:generate

# Compilar para producción
npm run build

# Iniciar servidor de producción
npm start
```

---

## Despliegue con Docker (Local y Servidor)

### Desarrollo Local (`docker-compose.yml`)

Asegúrate de haber levantado previamente `sgrai-api` (`cd ../api && docker compose up -d --build`) para que exista la red compartida `red_taller_software`, y de tener `.env` configurado con el mismo `JWT_SECRET` que `api/.env` y `web/.env`:

```bash
docker compose up -d --build
```

La aplicación queda expuesta en `http://localhost:7001/terreno`.

### Servidor de Producción (`docker-compose.server.yml`)

En el servidor (`https://sgrai.inf.uach.cl/terreno`), la imagen se descarga desde GHCR (`ghcr.io/sgrai-uach/web-app:${IMAGE_TAG:-develop}`) sin construir localmente y se conecta a la red externa `red_taller_software` con el puerto `127.0.0.1:7001:7001`. `sgrai-web` (`grupo1_frontend:3001`) reenvía el tráfico `/terreno*` hacia `grupo1_pwa:7001`.

Archivo `.env` junto a `docker-compose.server.yml`:

```dotenv
IMAGE_TAG=develop
PORT=7001
HOSTNAME=0.0.0.0
```

Comandos de despliegue:

```bash
docker network inspect red_taller_software >/dev/null 2>&1 || docker network create red_taller_software
docker compose -f docker-compose.server.yml pull
docker compose -f docker-compose.server.yml up -d --remove-orphans
```

---

## Documentación del Proyecto

- **Directrices para Agentes de IA:** [`AGENTS.md`](./AGENTS.md)
- **Guía Arquitectónica Maestra:** [`GEMINI.md`](./GEMINI.md)
- **Manuales de Usuario de Terreno:** [`sgrai-docs` (`docs/manuales/`)](./docs/manuals/)

---

## Licencia

Uso interno — Dirección de Gestión de Riesgos de Desastres (DGRD), Ilustre Municipalidad de Valdivia.
