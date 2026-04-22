# App de gastos comunes (Efe y Tai)

App web para registrar gastos de casa pagados en efectivo, repartirlos al 50/50 y ver siempre un resumen claro de quién debe a quién.

## Funcionalidades del MVP

- Autenticación con email y contraseña (Supabase Auth).
- Crear hogar compartido o unirse por código.
- CRUD de gastos con: importe, pagador, fecha y nota.
- Resumen automático: `X debe Y€ a Z`.
- Filtro por mes.
- Exportación CSV mensual.
- UI responsive para usar en desktop y móvil.

## Stack

- React + Vite + TypeScript
- Supabase (Postgres + Auth + RLS)

## Configuración local

1. Instala dependencias:

```bash
npm install
```

2. Crea el archivo `.env` a partir de `.env.example`:

```bash
cp .env.example .env
```

3. Rellena tus credenciales de Supabase en `.env`:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

4. Ejecuta el SQL de `supabase/schema.sql` en el SQL Editor de Supabase.

5. Arranca la app:

```bash
npm run dev
```

## Recomendación de uso

- Usuario 1 (ej. Efe): crea hogar y comparte el código.
- Usuario 2 (ej. Tai): se une con el código.
- Registrad gastos durante el mes y revisad el resumen en cualquier momento.
- Al cierre de mes, exportad CSV para guardar histórico.
# app-gastos
