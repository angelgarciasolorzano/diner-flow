# diner-flow

Visualizador interactivo de una **Simulación de Eventos Discretos (DES)** aplicada al flujo de servicio de un restaurante: llegada → mesero → cocina → mesa → caja → salida. Permite modificar en vivo la tasa de llegada y la capacidad de los recursos, y observar el comportamiento de colas, ocupación de mesas y KPIs en tiempo real.

## 🛠️ Stack

- React 19 + TypeScript
- Vite 8
- Tailwind CSS v4
- Zustand (estado)
- framer-motion (animaciones)
- Recharts (sparklines)
- mnemonist (cola de prioridad)
- nanoid (IDs)

## ⚙️ Requisitos previos

- Node.js 18 o superior
- npm 9 o superior

## 🚀 ¿Cómo arrancar el proyecto?

### 1. Clonar el repositorio

```bash
git clone <url-del-repo>
cd diner-flow
```

### 2. Instalar dependencias

```bash
npm install
```

### 3. Levantar el servidor de desarrollo

```bash
npm run dev
```

Por defecto Vite expone la app en [http://localhost:5173](http://localhost:5173).

### 4. Build de producción

```bash
npm run build
```

Genera los archivos estáticos optimizados en la carpeta `dist/`. El comando ejecuta `tsc -b && vite build`, por lo que también valida los tipos antes de empaquetar.

### 5. Previsualizar el build

```bash
npm run preview
```

## 📜 Scripts disponibles

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Inicia el servidor de desarrollo con HMR |
| `npm run build` | Compila y genera el bundle de producción |
| `npm run preview` | Sirve localmente el build de producción |
| `npm run lint` | Ejecuta ESLint sobre los archivos `.ts`/`.tsx` |

## 🧭 ¿Cómo usar la app?

1. Al abrir la app, la simulación **arranca automáticamente** con la configuración por defecto.
2. En el panel izquierdo puedes ajustar con sliders: cantidad de mesas, meseros, cocineros, cajas y la tasa de llegada λ.
3. En la cabecera superior central dispones de botones para pausar/reanudar, reiniciar y cambiar la velocidad (1×, 5×, 20×, 60×).
4. En el panel derecho verás las tarjetas de KPIs (L, W, atendidos, reloj de simulación) y sparklines de colas y utilización.
5. La vista central muestra la planta 2D del restaurante con los clientes moviéndose por cada etapa en tiempo real.

## 📁 Estructura del proyecto

```
src/
  simulation/        Motor DES (TypeScript puro, sin React)
  store/             Estado global con Zustand
  components/        Componentes UI (SVG, controles, KPIs)
  types/             Tipos compartidos
  App.tsx            Composición raíz + loop de animación
```

Para más detalle sobre arquitectura y convenciones, consultá [CLAUDE.md](CLAUDE.md).

---

## 🎓 Información académica

**Universidad Nacional de Ingeniería**

**Curso:** Simulación

**Integrantes:**

- Angel Noé García Solórzano
- Jouly Eisven González Alvarenga
- Guillermo Ernesto Castillo

### Resumen del proyecto

`diner-flow` es una aplicación web que implementa una simulación de eventos discretos del flujo de atención de un restaurante. Modela un sistema de colas multi-etapa donde los clientes pasan por las fases de esperar mesa, recibir mesero, ordenar, esperar comida, comer, pagar y salir. Los usuarios pueden experimentar modificando la cantidad de recursos disponibles (mesas, meseros, cocineros y cajas) y la tasa de llegada de los clientes, observando de forma visual e inmediata el impacto en métricas clásicas de teoría de colas como W (tiempo promedio en el sistema), L (clientes en el sistema), Wq (tiempo en cola) y la utilización ρ de cada recurso. El objetivo es servir como herramienta didáctica para comprender conceptos de simulación y análisis de sistemas de servicio.
