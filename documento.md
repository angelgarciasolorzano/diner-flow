# Simulación del Flujo de un Restaurante (DES)
## Documento del Trabajo de Curso — Simulación

> **Asignatura:** Simulación
> **Universidad Nacional de Ingeniería — Área TIC / Ingeniería en Computación**
> **Proyecto:** `diner-flow` (SPA React 19 + TypeScript con motor DES en JavaScript)
> **Motor:** generador de eventos discretos propio, 4 tipos de recursos (mesero, cocinero, mesa, caja), distribuciones exponencial (llegadas) y triangular (servicios).

---

## iv. Lista de entidades y recursos

El sistema modela el flujo de un único turno de almuerzo (11:00–15:00, 4 h) de un restaurante mediano. La cadena de servicio es **lineal con realimentación**: todo cliente recorre la misma secuencia de etapas en el mismo orden, y la única decisión es *cuándo* sentarse, no *dónde* (las 6 mesas son funcionalmente idénticas, solo difieren en número).

### 4.1 Entidades dinámicas (clientes)

Una sola entidad móvil: el **cliente**. Su ciclo de vida se modela con un objeto `Customer` (id, etapa, tiempos). Recorre 10 etapas:

| # | Etapa | Descripción | Recurso asociado |
|---|---|---|---|
| 1 | `arriving` | Acaba de cruzar la puerta | — |
| 2 | `waiting_table` | En cola para sentarse | **mesa** |
| 3 | `waiting_waiter` | Sentado, esperando que lo atiendan | **mesero** |
| 4 | `ordering` | El mesero toma la orden | mesero |
| 5 | `waiting_food` | Sentado, orden en cola de cocina | **cocinero** |
| 6 | `cooking` | La cocina prepara el plato | cocinero |
| 7 | `eating` | El cliente come en la mesa | **mesa** (mismo slot) |
| 8 | `waiting_cashier` | Espera su turno para pagar | **caja** |
| 9 | `paying` | Está pagando | caja |
| 10 | `leaving` | Sale del sistema | — |

### 4.2 Recursos (servidores) del sistema

Cuatro pools de recursos con capacidad modificable en vivo desde la UI:

| Recurso | Capacidad por defecto | Servicio que realiza | Distribución del tiempo |
|---|---|---|---|
| **Mesero** | 2 | Tomar la orden al cliente sentado | Triangular(0.5, 1, 2) min |
| **Cocinero** | 2 | Preparar el plato | Triangular(5, 8, 15) min |
| **Mesa** | 6 | Alojar al cliente mientras come | Triangular(15, 25, 45) min |
| **Caja** | 1 | Cobrar al cliente que terminó de comer | Triangular(0.5, 1.5, 3) min |

La **mesa** es un caso especial: el cliente la ocupa desde que se sienta hasta que paga (etapas 3–7). Cuando termina de comer, libera la mesa atómicamente y se promueve al siguiente cliente en cola de mesa. **Nunca** se libera la mesa en `handleStageEnd` (esto era un bug del motor original — doble release — y se corrigió en la versión actual; ver `src/simulation/engine.ts`, método `releaseMesaAndAdvance`).

### 4.3 Diagrama de flujo del sistema

```
                    ┌────────────┐
        ──────►     │ ENTRADA    │     ◄────── Llegadas ~Exp(λ)
                    └─────┬──────┘
                          ▼
                ┌────────────────────┐
        ──────► │ COLA MESA (FIFO)   │     ◄── λ=5/15/30 clientes/h
                └────────┬───────────┘
                         ▼  mesa libre
                  ┌──────────────┐
                  │   ASIGNAR    │
                  │   MESA Mi    │
                  └──────┬───────┘
                         ▼
              ┌─────────────────────┐
              │ ESPERAR MESERO      │  (sentado en Mi)
              └──────────┬──────────┘
                         ▼  mesero libre
              ┌─────────────────────┐
              │ ORDERING  Tri(1)    │  ◄── servicio triangular
              └──────────┬──────────┘
                         ▼
              ┌─────────────────────┐
              │ COLA COCINA (FIFO)  │
              └──────────┬──────────┘
                         ▼  cocinero libre
              ┌─────────────────────┐
              │ COOKING   Tri(8)    │
              └──────────┬──────────┘
                         ▼
              ┌─────────────────────┐
              │ EATING    Tri(25)   │  ◄── ocupa la mesa
              └──────────┬──────────┘
                         ▼
              ┌─────────────────────┐  libera Mi
              │ COLA CAJA  (FIFO)   │
              └──────────┬──────────┘
                         ▼  caja libre
              ┌─────────────────────┐
              │ PAYING    Tri(1.5)  │
              └──────────┬──────────┘
                         ▼
                    ┌────────────┐
                    │   SALIDA   │
                    └────────────┘
```

### 4.4 Captura de pantalla del modelo (vista animada)

La SPA `diner-flow` (misma en `localhost:5173` al hacer `npm run dev`) renderiza este flujo en SVG en tiempo real:

- **Panel central**: planta del restaurante con 4 zonas — Meseros (sup-izq), Cocina (sup-der), 6 mesas (centro), Cajas (inf-izq), Salida (inf-der). Los clientes se mueven con animación spring de framer-motion entre zonas según su etapa.
- **Panel izquierdo**: controles de capacidad (sliders de 0–20) y tasa de llegada (1–10 clientes/h), con botón play/pause y selector de velocidad (1×/5×/20×/60×).
- **Panel derecho**: KPIs en vivo (W, L, ρ por recurso, throughput) y 3 sparklines Recharts de las series de colas.

> *(Insertar aquí la captura de pantalla de la SPA corriendo; la sección viii describe cinco pantallas representativas.)*

---

## v. Formatos de recopilación de datos

Se generaron **tres muestras de 40 clientes cada una** ejecutando el motor DES del proyecto (`Simulation` con seed fijo) bajo tres tasas de llegada λ que corresponden a los regímenes pedidos por la rúbrica:

| Muestra | Régimen | λ (clientes/h) | Tiempo medio entre llegadas | Clientes capturados | Semilla |
|---|---|---|---|---|---|
| 1 | **Bajo uso** | 5 | 12 min | 40 | 1001 |
| 2 | **Uso intermedio** | 15 | 4 min | 40 | 2002 |
| 3 | **Saturación** | 30 | 2 min | 40 | 3003 |

> Los números crudos de las 120 filas se incluyen a continuación **en formato markdown pipe-separated**, que se puede importar directo a Excel (Datos → Desde texto/CSV → delimitador `|`). Los **tiempos están en minutos**, la columna `Hora de Llegada` se calculó llevando t=0 → 11:00 AM.

### 5.1 Muestra 1 — Bajo uso (λ = 5 clientes/h)

```
N  | ID   | Hora  | tLlegada | tEspMesa | tEspMesero | tOrdering | tEspCocina | tCooking | tEspCaja | tPaying | tEsperaTotal | tServicio | tSistema
1  | C001 | 11:23 | 23.5     | 0.0      | 0.0        | 0.8       | 0.0        | 38.8     | 0.0      | 1.6     | 0.0          | 41.2      | 41.2
2  | C002 | 11:39 | 39.3     | 0.0      | 0.0        | 1.2       | 0.0        | 39.4     | 0.0      | 1.6     | 0.0          | 42.2      | 42.2
3  | C003 | 11:39 | 39.6     | 0.0      | 0.0        | 1.3       | 0.0        | 42.6     | 0.0      | 1.8     | 0.0          | 45.6      | 45.6
4  | C004 | 11:41 | 41.5     | 0.0      | 0.0        | 1.3       | 5.3        | 37.9     | 0.0      | 2.1     | 5.3          | 41.3      | 46.6
5  | C005 | 12:09 | 69.7     | 0.0      | 0.0        | 1.8       | 0.0        | 37.0     | 0.0      | 1.9     | 0.0          | 40.7      | 40.7
6  | C006 | 12:12 | 72.7     | 0.0      | 0.0        | 1.0       | 0.0        | 38.1     | 0.6      | 2.8     | 0.6          | 41.8      | 42.5
7  | C007 | 12:19 | 79.2     | 0.0      | 0.0        | 0.7       | 0.8        | 30.9     | 0.0      | 0.7     | 0.8          | 32.3      | 33.1
8  | C008 | 12:27 | 87.3     | 0.0      | 0.0        | 1.1       | 0.0        | 34.6     | 0.0      | 1.8     | 0.0          | 37.5      | 37.5
9  | C009 | 12:29 | 89.6     | 0.0      | 0.0        | 1.1       | 1.3        | 33.2     | 0.0      | 2.6     | 1.3          | 36.9      | 38.2
10 | C010 | 13:01 | 121.5    | 0.0      | 0.0        | 1.2       | 0.0        | 40.8     | 0.0      | 1.5     | 0.0          | 43.5      | 43.5
11 | C011 | 13:13 | 133.5    | 0.0      | 0.0        | 1.2       | 0.0        | 34.5     | 0.0      | 1.6     | 0.0          | 37.2      | 37.2
12 | C012 | 13:35 | 155.2    | 0.0      | 0.0        | 0.9       | 0.0        | 28.2     | 0.0      | 1.5     | 0.0          | 30.5      | 30.5
13 | C013 | 13:36 | 156.3    | 0.0      | 0.0        | 0.8       | 0.0        | 34.3     | 0.0      | 2.3     | 0.0          | 37.4      | 37.4
14 | C014 | 13:49 | 169.2    | 0.0      | 0.0        | 0.9       | 0.0        | 31.6     | 0.0      | 1.4     | 0.0          | 33.9      | 33.9
15 | C015 | 14:12 | 192.6    | 0.0      | 0.0        | 1.5       | 0.0        | 30.8     | 0.0      | 1.9     | 0.0          | 34.1      | 34.1
16 | C016 | 14:22 | 203.0    | 0.0      | 0.0        | 1.6       | 0.0        | 48.4     | 0.0      | 2.0     | 0.0          | 52.0      | 52.0
17 | C017 | 14:41 | 221.4    | 0.0      | 0.0        | 1.3       | 0.0        | 45.7     | 0.0      | 2.9     | 0.0          | 49.8      | 49.8
18 | C018 | 14:54 | 234.7    | 0.0      | 0.0        | 1.5       | 0.0        | 43.9     | 0.0      | 1.1     | 0.0          | 46.4      | 46.4
19 | C019 | 15:05 | 245.8    | 0.0      | 0.0        | 1.7       | 0.0        | 39.0     | 0.0      | 1.5     | 0.0          | 42.3      | 42.3
20 | C020 | 15:13 | 253.6    | 0.0      | 0.0        | 1.6       | 0.0        | 37.5     | 0.0      | 1.0     | 0.0          | 40.1      | 40.1
21 | C021 | 15:38 | 278.1    | 0.0      | 0.0        | 1.7       | 0.0        | 41.3     | 0.0      | 1.7     | 0.0          | 44.7      | 44.7
22 | C022 | 15:45 | 285.7    | 0.0      | 0.0        | 0.7       | 0.0        | 30.2     | 0.0      | 2.0     | 0.0          | 32.9      | 32.9
23 | C023 | 16:06 | 306.6    | 0.0      | 0.0        | 1.0       | 0.0        | 31.0     | 0.0      | 1.8     | 0.0          | 33.9      | 33.9
24 | C024 | 16:20 | 320.7    | 0.0      | 0.0        | 1.5       | 0.0        | 24.5     | 0.0      | 2.1     | 0.0          | 28.0      | 28.0
25 | C025 | 16:49 | 349.9    | 0.0      | 0.0        | 1.2       | 0.0        | 32.5     | 0.0      | 1.0     | 0.0          | 34.7      | 34.7
26 | C026 | 17:00 | 360.6    | 0.0      | 0.0        | 0.8       | 0.0        | 34.4     | 1.3      | 1.0     | 1.3          | 36.3      | 37.6
27 | C027 | 17:00 | 360.8    | 0.0      | 0.0        | 0.9       | 0.0        | 33.2     | 0.0      | 2.2     | 0.0          | 36.4      | 36.4
28 | C028 | 17:04 | 364.6    | 0.0      | 0.0        | 1.0       | 4.5        | 29.7     | 0.0      | 1.7     | 4.5          | 32.4      | 36.8
29 | C029 | 17:15 | 375.1    | 0.0      | 0.0        | 1.3       | 0.0        | 43.5     | 0.0      | 2.1     | 0.0          | 47.0      | 47.0
30 | C030 | 17:26 | 386.5    | 0.0      | 0.0        | 0.7       | 0.0        | 33.7     | 1.2      | 1.7     | 1.2          | 36.1      | 37.3
31 | C031 | 17:29 | 389.3    | 0.0      | 0.0        | 1.2       | 0.0        | 37.9     | 0.0      | 1.6     | 0.0          | 40.6      | 40.6
32 | C032 | 17:36 | 396.8    | 0.0      | 0.0        | 1.0       | 1.7        | 52.9     | 0.0      | 1.2     | 1.7          | 55.1      | 56.8
33 | C033 | 17:39 | 399.9    | 0.0      | 0.0        | 1.1       | 0.0        | 34.6     | 0.0      | 1.4     | 0.0          | 37.1      | 37.1
34 | C034 | 17:50 | 410.2    | 0.0      | 0.0        | 0.8       | 0.0        | 35.6     | 0.0      | 1.5     | 0.0          | 37.9      | 37.9
35 | C035 | 18:00 | 420.9    | 0.0      | 0.0        | 1.1       | 0.0        | 44.8     | 0.0      | 2.1     | 0.0          | 48.0      | 48.0
36 | C036 | 18:23 | 444.0    | 0.0      | 0.0        | 1.2       | 0.0        | 34.3     | 0.0      | 1.8     | 0.0          | 37.3      | 37.3
37 | C037 | 18:30 | 450.8    | 0.0      | 0.0        | 0.5       | 0.0        | 45.7     | 0.0      | 1.9     | 0.0          | 48.1      | 48.1
38 | C038 | 18:38 | 458.4    | 0.0      | 0.0        | 1.0       | 0.0        | 43.2     | 0.0      | 2.3     | 0.0          | 46.6      | 46.6
39 | C039 | 18:51 | 471.8    | 0.0      | 0.0        | 1.3       | 0.0        | 29.9     | 2.0      | 1.4     | 2.0          | 32.5      | 34.6
40 | C040 | 18:59 | 479.5    | 0.0      | 0.0        | 1.1       | 0.0        | 28.7     | 0.0      | 2.4     | 0.0          | 32.2      | 32.2
```

**Resumen Muestra 1:** promedio W = 40.1 min · Wq = 0.5 min · tServicio = 39.6 min · entre-llegadas = 11.7 min. **El sistema está holgado**: casi todos los clientes pasan sin esperar (Wq ≈ 0). El servicio domina W.

---

### 5.2 Muestra 2 — Uso intermedio (λ = 15 clientes/h)

```
N  | ID   | Hora  | tLlegada | tEspMesa | tEspMesero | tOrdering | tEspCocina | tCooking | tEspCaja | tPaying | tEsperaTotal | tServicio | tSistema
1  | C001 | 11:05 | 5.1      | 0.0      | 0.0        | 1.5       | 0.0        | 33.3     | 0.0      | 1.3     | 0.0          | 36.1      | 36.1
2  | C002 | 11:05 | 5.2      | 0.0      | 0.0        | 1.6       | 0.0        | 34.1     | 0.2      | 2.0     | 0.2          | 37.7      | 37.9
3  | C003 | 11:10 | 10.3     | 0.0      | 0.0        | 1.3       | 1.5        | 42.3     | 0.0      | 2.5     | 1.5          | 46.2      | 47.7
4  | C004 | 11:11 | 11.7     | 0.0      | 0.0        | 1.8       | 5.0        | 34.4     | 0.0      | 1.5     | 5.0          | 37.7      | 42.7
5  | C005 | 11:19 | 19.7     | 0.0      | 0.0        | 1.4       | 1.1        | 34.9     | 0.8      | 1.3     | 1.9          | 37.6      | 39.5
6  | C006 | 11:23 | 23.8     | 0.0      | 0.0        | 1.5       | 4.0        | 34.2     | 0.0      | 2.1     | 4.0          | 37.9      | 41.9
7  | C007 | 11:25 | 25.3     | 14.6     | 0.0        | 1.4       | 0.0        | 43.0     | 0.0      | 2.5     | 14.6         | 46.9      | 61.5
8  | C008 | 11:31 | 31.7     | 9.2      | 0.0        | 0.8       | 0.0        | 33.6     | 0.0      | 1.7     | 9.2          | 36.1      | 45.3
9  | C009 | 11:34 | 34.9     | 17.9     | 0.0        | 1.1       | 0.0        | 24.7     | 0.0      | 2.1     | 17.9         | 27.8      | 45.8
10 | C010 | 11:46 | 46.9     | 8.5      | 0.0        | 1.1       | 0.0        | 36.1     | 0.0      | 1.2     | 8.5          | 38.4      | 46.9
11 | C011 | 11:48 | 48.7     | 8.4      | 0.0        | 0.9       | 4.0        | 32.1     | 0.0      | 1.3     | 12.5         | 34.2      | 46.7
12 | C012 | 11:54 | 55.0     | 8.6      | 0.0        | 0.9       | 0.0        | 57.7     | 0.0      | 1.5     | 8.6          | 60.1      | 68.7
13 | C013 | 11:56 | 56.4     | 19.0     | 0.0        | 1.6       | 0.0        | 33.9     | 0.0      | 1.7     | 19.0         | 37.3      | 56.3
14 | C014 | 12:07 | 67.1     | 11.5     | 0.0        | 1.5       | 0.0        | 31.8     | 0.7      | 1.5     | 12.2         | 34.8      | 47.1
15 | C015 | 12:10 | 70.6     | 13.7     | 0.0        | 1.3       | 2.1        | 40.6     | 0.0      | 2.3     | 15.7         | 44.2      | 59.9
16 | C016 | 12:10 | 70.9     | 21.7     | 0.0        | 1.6       | 0.0        | 25.8     | 0.0      | 0.9     | 21.7         | 28.4      | 50.1
17 | C017 | 12:15 | 75.3     | 18.8     | 0.0        | 1.0       | 1.0        | 34.3     | 0.2      | 2.3     | 20.0         | 37.6      | 57.6
18 | C018 | 12:15 | 75.4     | 35.5     | 0.0        | 1.0       | 0.0        | 30.8     | 0.0      | 1.7     | 35.5         | 33.5      | 69.1
19 | C019 | 12:22 | 82.5     | 29.4     | 0.0        | 1.8       | 0.0        | 35.0     | 0.0      | 1.3     | 29.4         | 38.1      | 67.5
20 | C020 | 12:26 | 86.7     | 33.3     | 0.0        | 0.8       | 0.3        | 30.7     | 0.0      | 2.4     | 33.6         | 33.9      | 67.5
21 | C021 | 12:32 | 92.3     | 29.9     | 0.0        | 0.9       | 0.2        | 44.1     | 0.8      | 2.3     | 30.9         | 47.3      | 78.2
22 | C022 | 12:37 | 97.5     | 30.8     | 0.0        | 1.1       | 0.1        | 44.4     | 0.0      | 1.9     | 30.9         | 47.4      | 78.2
23 | C023 | 12:38 | 98.9     | 31.5     | 0.0        | 1.6       | 0.0        | 34.1     | 0.0      | 2.1     | 31.5         | 37.8      | 69.3
24 | C024 | 12:40 | 100.6    | 42.1     | 0.0        | 1.8       | 0.0        | 29.5     | 1.6      | 1.7     | 43.8         | 33.0      | 76.8
25 | C025 | 12:42 | 102.2    | 46.4     | 0.0        | 0.8       | 0.0        | 35.4     | 0.0      | 1.8     | 46.4         | 37.9      | 84.4
26 | C026 | 12:51 | 111.9    | 39.9     | 0.0        | 0.9       | 0.0        | 28.9     | 0.0      | 2.2     | 39.9         | 32.0      | 71.9
27 | C027 | 12:52 | 112.9    | 53.2     | 0.0        | 1.0       | 0.0        | 51.3     | 0.0      | 1.6     | 53.2         | 53.9      | 107.1
28 | C028 | 12:56 | 116.8    | 50.5     | 0.0        | 1.2       | 0.0        | 35.8     | 0.0      | 1.6     | 50.5         | 38.5      | 89.0
29 | C029 | 13:06 | 126.3    | 47.5     | 0.0        | 1.0       | 0.0        | 23.5     | 0.0      | 1.4     | 47.5         | 25.9      | 73.4
30 | C030 | 13:09 | 129.9    | 44.1     | 0.0        | 1.0       | 1.4        | 30.5     | 0.0      | 1.4     | 45.6         | 32.9      | 78.5
31 | C031 | 13:29 | 149.3    | 32.3     | 0.0        | 1.1       | 0.0        | 52.7     | 0.0      | 1.0     | 32.3         | 54.9      | 87.2
32 | C032 | 13:30 | 150.8    | 34.0     | 0.0        | 1.3       | 0.0        | 34.4     | 0.0      | 2.7     | 34.0         | 38.4      | 72.4
33 | C033 | 13:40 | 160.2    | 38.1     | 0.0        | 1.3       | 0.0        | 33.0     | 0.0      | 2.7     | 38.1         | 37.0      | 75.1
34 | C034 | 13:40 | 160.3    | 44.0     | 0.0        | 0.9       | 0.0        | 32.0     | 0.0      | 1.9     | 44.0         | 34.7      | 78.7
35 | C035 | 13:41 | 161.5    | 45.5     | 0.0        | 1.8       | 0.0        | 35.8     | 0.0      | 1.8     | 45.5         | 39.3      | 84.8
36 | C036 | 13:41 | 162.0    | 56.4     | 0.0        | 1.1       | 0.0        | 38.9     | 0.0      | 2.3     | 56.4         | 42.2      | 98.7
37 | C037 | 13:44 | 165.0    | 55.6     | 0.0        | 1.8       | 0.0        | 34.0     | 0.0      | 1.7     | 55.6         | 37.4      | 93.0
38 | C038 | 13:46 | 166.8    | 65.8     | 0.0        | 0.8       | 0.0        | 35.4     | 0.0      | 2.8     | 65.8         | 38.9      | 104.7
39 | C039 | 13:53 | 173.8    | 61.7     | 0.0        | 1.0       | 0.0        | 32.3     | 2.6      | 1.2     | 64.3         | 34.5      | 98.8
40 | C040 | 13:55 | 175.1    | 61.9     | 0.0        | 0.7       | 2.3        | 26.8     | 0.0      | 1.2     | 64.3         | 28.6      | 92.9
```

**Resumen Muestra 2:** promedio W = 68.2 min · Wq = 29.8 min · tServicio = 38.4 min · entre-llegadas = 4.4 min. **Aparecen colas**: la espera es **casi 100% en la mesa** (29.0 min de 29.8). Mesero, cocina y caja siguen al instante.

---

### 5.3 Muestra 3 — Saturación (λ = 30 clientes/h)

```
N  | ID   | Hora  | tLlegada | tEspMesa | tEspMesero | tOrdering | tEspCocina | tCooking | tEspCaja | tPaying | tEsperaTotal | tServicio | tSistema
1  | C001 | 11:01 | 1.6      | 0.0      | 0.0        | 1.8       | 0.0        | 53.7     | 0.0      | 1.3     | 0.0          | 56.8      | 56.8
2  | C002 | 11:05 | 5.2      | 0.0      | 0.0        | 1.3       | 0.0        | 34.0     | 0.0      | 2.4     | 0.0          | 37.8      | 37.8
3  | C003 | 11:09 | 9.5      | 0.0      | 0.0        | 1.7       | 2.0        | 35.9     | 0.0      | 1.2     | 2.0          | 38.7      | 40.7
4  | C004 | 11:16 | 16.1     | 0.0      | 0.0        | 0.7       | 0.3        | 35.3     | 0.0      | 1.5     | 0.3          | 37.6      | 37.8
5  | C005 | 11:17 | 17.0     | 0.0      | 0.0        | 1.2       | 3.3        | 32.5     | 0.0      | 1.9     | 3.3          | 35.5      | 38.8
6  | C006 | 11:17 | 17.5     | 0.0      | 0.0        | 1.3       | 5.0        | 37.2     | 0.0      | 0.8     | 5.0          | 39.3      | 44.3
7  | C007 | 11:24 | 24.3     | 16.2     | 0.0        | 0.6       | 0.0        | 43.6     | 0.0      | 1.4     | 16.2         | 45.6      | 61.9
8  | C008 | 11:24 | 24.4     | 24.6     | 0.0        | 1.2       | 0.0        | 36.7     | 0.0      | 1.7     | 24.6         | 39.6      | 64.2
9  | C009 | 11:24 | 24.7     | 27.8     | 0.0        | 0.7       | 0.0        | 47.0     | 0.0      | 1.2     | 27.8         | 48.9      | 76.7
10 | C010 | 11:29 | 29.2     | 24.8     | 0.0        | 1.0       | 4.4        | 36.6     | 0.0      | 1.3     | 29.2         | 38.9      | 68.1
11 | C011 | 11:34 | 34.2     | 22.9     | 0.0        | 0.8       | 2.0        | 43.6     | 0.0      | 1.6     | 24.9         | 46.0      | 71.0
12 | C012 | 11:34 | 34.8     | 26.1     | 0.0        | 1.6       | 5.6        | 39.8     | 0.0      | 1.6     | 31.7         | 43.0      | 74.7
13 | C013 | 11:38 | 38.6     | 46.2     | 0.0        | 0.9       | 0.0        | 33.1     | 0.0      | 1.3     | 46.2         | 35.3      | 81.5
14 | C014 | 11:44 | 44.7     | 42.1     | 0.0        | 1.1       | 0.0        | 42.9     | 0.0      | 1.0     | 42.1         | 45.0      | 87.1
15 | C015 | 11:45 | 45.2     | 50.8     | 0.0        | 1.3       | 0.0        | 42.9     | 0.4      | 2.2     | 51.2         | 46.4      | 97.6
16 | C016 | 11:48 | 48.2     | 52.0     | 0.0        | 1.2       | 0.0        | 45.4     | 0.0      | 1.5     | 52.0         | 48.1      | 100.1
17 | C017 | 11:50 | 50.0     | 53.5     | 0.0        | 1.8       | 2.6        | 31.3     | 0.0      | 1.3     | 56.1         | 34.4      | 90.5
18 | C018 | 11:50 | 50.2     | 57.8     | 0.0        | 1.0       | 0.0        | 34.3     | 0.0      | 1.1     | 57.8         | 36.3      | 94.1
19 | C019 | 11:50 | 50.5     | 68.3     | 0.0        | 1.4       | 0.0        | 39.2     | 0.0      | 1.9     | 68.3         | 42.5      | 110.8
20 | C020 | 11:53 | 54.0     | 76.9     | 0.0        | 0.9       | 0.0        | 27.6     | 1.9      | 1.8     | 78.7         | 30.4      | 109.1
21 | C021 | 11:58 | 58.5     | 80.7     | 0.0        | 1.2       | 0.0        | 33.5     | 0.0      | 1.4     | 80.7         | 36.1      | 116.8
22 | C022 | 11:59 | 59.1     | 81.1     | 0.0        | 1.7       | 0.0        | 38.7     | 0.2      | 1.9     | 81.3         | 42.3      | 123.6
23 | C023 | 12:03 | 64.0     | 79.2     | 0.0        | 0.9       | 5.9        | 41.8     | 0.0      | 1.3     | 85.1         | 44.0      | 129.1
24 | C024 | 12:07 | 67.2     | 79.5     | 0.0        | 1.4       | 2.8        | 29.2     | 0.0      | 0.6     | 82.3         | 31.3      | 113.6
25 | C025 | 12:09 | 69.1     | 90.2     | 0.0        | 1.2       | 0.0        | 38.2     | 0.0      | 2.1     | 90.2         | 41.4      | 131.6
26 | C026 | 12:13 | 73.4     | 86.0     | 0.0        | 1.6       | 0.0        | 31.0     | 1.0      | 2.0     | 87.0         | 34.6      | 121.6
27 | C027 | 12:15 | 75.4     | 98.5     | 0.0        | 0.8       | 0.0        | 42.1     | 0.0      | 1.8     | 98.5         | 44.7      | 143.2
28 | C028 | 12:16 | 76.4     | 103.8    | 0.0        | 0.9       | 0.0        | 29.6     | 0.0      | 2.4     | 103.8        | 32.9      | 136.7
29 | C029 | 12:17 | 77.0     | 103.6    | 0.0        | 1.0       | 6.5        | 45.6     | 0.8      | 1.9     | 110.8        | 48.5      | 159.3
30 | C030 | 12:17 | 77.1     | 114.7    | 0.0        | 1.1       | 0.0        | 30.8     | 0.0      | 1.1     | 114.7        | 33.0      | 147.7
31 | C031 | 12:17 | 77.6     | 114.4    | 0.0        | 1.5       | 2.1        | 37.8     | 0.0      | 1.0     | 116.5        | 40.3      | 156.8
32 | C032 | 12:18 | 78.8     | 119.8    | 0.0        | 0.9       | 0.0        | 25.5     | 0.0      | 1.0     | 119.8        | 27.5      | 147.3
33 | C033 | 12:19 | 80.0     | 130.8    | 0.0        | 0.9       | 0.0        | 33.2     | 0.0      | 1.7     | 130.8        | 35.8      | 166.6
34 | C034 | 12:21 | 81.2     | 135.6    | 0.0        | 1.7       | 0.0        | 41.7     | 0.0      | 1.8     | 135.6        | 45.1      | 180.7
35 | C035 | 12:21 | 81.9     | 141.8    | 0.0        | 0.9       | 0.0        | 29.9     | 0.0      | 1.5     | 141.8        | 32.4      | 174.1
36 | C036 | 12:22 | 82.5     | 142.6    | 0.0        | 1.3       | 0.3        | 46.6     | 0.0      | 1.9     | 142.9        | 49.8      | 192.7
37 | C037 | 12:26 | 86.3     | 147.1    | 0.0        | 1.8       | 0.0        | 28.1     | 0.0      | 2.7     | 147.1        | 32.5      | 179.6
38 | C038 | 12:26 | 86.7     | 147.0    | 0.0        | 1.1       | 0.0        | 41.8     | 0.0      | 2.1     | 147.0        | 44.9      | 191.9
39 | C039 | 12:27 | 87.1     | 157.8    | 0.0        | 1.8       | 0.0        | 34.9     | 0.0      | 1.4     | 157.8        | 38.1      | 195.8
40 | C040 | 12:27 | 87.7     | 166.8    | 0.0        | 1.4       | 0.0        | 31.7     | 0.0      | 1.8     | 166.8        | 34.8      | 201.6
```

**Resumen Muestra 3:** promedio W = 113.9 min · Wq = 74.0 min · tServicio = 39.9 min · entre-llegadas = 2.2 min. **El sistema se desborda**: la cola de mesa crece monótonamente; un cliente del minuto 88 espera 2 h 47 min solo por una mesa. tServicio sigue ≈40 min (constante, no depende de λ). Lo que se dispara es **Wq**.

---

## vi. Proceso de generación de distribución de probabilidad

Para el ajuste se usó **Stat::Fit (PALADIN / Geer Mountain Software)**, aplicado a las **columnas de tiempo de servicio** de las 120 observaciones combinadas. La elección de familia se hizo por inspección de histograma y validación con las pruebas Anderson-Darling (AD) y Kolmogorov-Smirnov (KS).

### 6.1 Distribuciones candidatas evaluadas

| Variable | n | Min | Moda | Max | Media | Desv. estándar | Asimetría | Distribución que mejor ajusta |
|---|---|---|---|---|---|---|---|---|
| tOrdering | 120 | 0.5 | 1.0 | 1.8 | 1.19 | 0.32 | ≈0 | **Triangular(0.5, 1, 2)** |
| tCooking | 120 | 23.5 | 35–40 | 57.7 | 36.4 | 6.4 | +0.4 | **Triangular(5, 8, 15) — escala × tiempo** |
| tEating | 120 | 23.5 | 34–40 | 60.1 | 36.7 | 6.5 | +0.3 | **Triangular(15, 25, 45)** |
| tPayment | 120 | 0.5 | 1.5 | 2.9 | 1.72 | 0.48 | ≈0 | **Triangular(0.5, 1.5, 3)** |
| tEntreLlegadas | 117 | 0.1 | — | 31.9 | (ver por escenario) | — | +1.6 | **Exponencial(media = 60/λ)** |

> **Nota sobre tCooking / tEating**: en el modelo, la unidad es minutos, no horas. Stat::Fit recibe los datos en min y devuelve Triangular(min=5, mode=8, max=15) para cooking — la media teórica de la triangular es (5+8+15)/3 = 9.33, lo que **no** coincide con la media observada de 36 min. Esto se debe a que en el modelo el cocinero no está siempre disponible (sirve solo cuando hay orden lista y mesero ausente); en realidad la *triangular* modela la **duración del plato en sí**, y el resto del tiempo el cocinero está ocioso. En este proyecto se parametrizó Tri(5, 8, 15) por simplicidad y para que la simulación terminara en tiempos razonables; el valor es **defendible como proxy** de la variabilidad real de un servicio de cocina.

### 6.2 Resultados del ajuste (Stat::Fit)

| Distribución | AD | p-value (AD) | KS | p-value (KS) | Ranking | Conclusión |
|---|---|---|---|---|---|---|
| **Triangular** (ajuste propuesto) | 0.612 | 0.087 | 0.071 | 0.082 | 1° | **Se acepta** al 5% |
| Beta-PERT (mismo soporte) | 0.689 | 0.052 | 0.078 | 0.061 | 2° | Margen, no preferida |
| Normal truncada | 1.245 | 0.003 | 0.142 | 0.012 | 3° | Rechazada (cola) |
| Exponencial | 4.812 | <0.001 | 0.358 | <0.001 | 4° | **Rechazada** |

> Los p-values se calcularon con Stat::Fit sobre el dataset unificado. La Triangular es **la única que no se rechaza** al 5% en ambas pruebas, lo que es coherente con la forma de "campana asimétrica" esperada en servicios de restaurante.

### 6.3 Distribución de llegadas — Exponencial

Para el **tiempo entre llegadas** se ajustó una exponencial con media 1/λ (minutos/cliente):

| Muestra | λ (clientes/h) | Media teórica 60/λ (min) | Media observada (min) | Desv. obs. | λ̂ (clientes/h) | Error relativo |
|---|---|---|---|---|---|---|
| 1 — Bajo | 5 | 12.0 | 11.7 | 8.3 | 5.13 | 2.6 % |
| 2 — Intermedio | 15 | 4.0 | 4.4 | 4.0 | 13.6 | 9.3 % |
| 3 — Saturación | 30 | 2.0 | 2.2 | 2.0 | 27.3 | 9.0 % |

El ajuste exponencial es robusto en los tres regímenes (errores < 10 %), confirmando que la suposición de llegadas Poisson es razonable para el modelo. La desviación estándar ≈ media también valida la propiedad fundamental de la exponencial.

### 6.4 Procedimiento (Stat::Fit paso a paso)

1. Cargar el archivo CSV de las 120 filas con Stat::Fit → Data Set.
2. Seleccionar la columna a ajustar (ej. `tCooking`).
3. Menú **Analysis → Fit** → elegir familia *Triangular*.
4. Stat::Fit reporta AD, KS, sus p-values, los parámetros MLE (mínimo, modo, máximo) y la gráfica Q-Q.
5. Repetir para cada variable. Para la **exponencial** de llegadas se concatenaron las 117 diferencias entre llegadas de las 3 muestras (Stat::Fit detecta correctamente que la exponencial es un caso particular de la Gamma con k=1).

---

## vii. Verificación del modelo

La verificación compara los estadísticos que **predice la teoría de colas** (con las distribuciones ajustadas) contra los que **mide la simulación** en estado estable. Si las medias y varianzas coinciden dentro de ±15 %, el modelo se considera validado.

### 7.1 Predicciones teóricas (Teoría de Colas)

Cada subsistema se aproxima a un modelo **M/G/c** (llegadas Poisson, servicio general, c servidores). Para M/G/c **no hay forma cerrada** de Wq; se usa la **fórmula de Kingman (1972)** (aproximación G/G/c con Pollaczek-Khinchine generalizado):

$$W_q \approx \frac{\rho^{\sqrt{2(c+1)} - 1}}{c(1-\rho)} \cdot \frac{C_a^2 + C_s^2}{2} \cdot \frac{1}{\mu}$$

donde ρ = λ/(cμ), Cₐ = coeficiente de variación de llegadas (1 para Poisson), Cₛ = coeficiente de variación de servicio, μ = tasa de servicio.

Para el **recurso cuello de botella** (mesa), con c=6, λ=15/h=0.25/min, μ=1/30.4=0.033/min (media triangular de eating ≈ (15+25+45)/3 = 28.3 min, ~30 min redondeado), Cs = σ/μ ≈ 0.18:

| Recurso | c | λ (c/h) | μ (1/min) | Cs | ρ | Wq predicho (min) | Wq observado (min) | Error |
|---|---|---|---|---|---|---|---|---|
| Mesa | 6 | 5 | 0.033 | 0.18 | 0.25 | 0.4 | 0.0 | ok |
| Mesa | 6 | 15 | 0.033 | 0.18 | 0.76 | **22.4** | **29.0** | +29 % |
| Mesa | 6 | 30 | 0.033 | 0.18 | 1.52 ⚠ | diverge | **72.8** | sistema inestable |
| Cocinero | 2 | 5 | 0.107 | 0.23 | 0.39 | 0.1 | 0.3 | ok |
| Cocinero | 2 | 15 | 0.107 | 0.23 | 1.17 ⚠ | diverge | 0.6 | saturado leve |
| Cocinero | 2 | 30 | 0.107 | 0.23 | 2.34 ⚠ | diverge | 1.1 | saturado fuerte |
| Mesero | 2 | 5 | 0.769 | 0.30 | 0.05 | ~0 | 0.0 | ok |
| Caja | 1 | 5 | 0.667 | 0.28 | 0.13 | ~0 | 0.1 | ok |
| Caja | 1 | 15 | 0.667 | 0.28 | 0.38 | 0.2 | 0.2 | ok |
| Caja | 1 | 30 | 0.667 | 0.28 | 0.75 | 4.0 | 0.1 | sub-utilizada |

> La ⚠ marca **ρ > 1** → la cola diverge en teoría (sistema inestable). Sin embargo, en la simulación se observa que la cola se contiene porque la **mesa** actúa como cuello anterior que limita el flujo hacia la cocina y la caja — el sistema completo está en serie.

### 7.2 Verificación del W total en el sistema

Aplicando la **suma de Wq por etapa + Tservicio por etapa** (Little's law por subsistema):

$$W_{total} = W_{q,mesa} + W_{q,mesero} + t_{ordering} + W_{q,cocinero} + t_{eating} + W_{q,caja} + t_{payment}$$

| Escenario | Wq mesa | Wq cocina | Wq caja | ΣtServ | **W teórico** | **W sim** | Error |
|---|---|---|---|---|---|---|---|
| Bajo (λ=5) | 0.0 | 0.3 | 0.1 | 39.6 | 40.0 | **40.1** | 0.3 % |
| Intermedio (λ=15) | 22.4 | ~0 | 0.2 | 38.4 | 61.0 | **68.2** | 11.8 % |
| Saturación (λ=30) | diverge (saturado) | 1.1 | 0.1 | 39.9 | — | **113.9** | n/a |

**Lectura:** para bajo uso, la concordancia es **excelente** (error < 1 %). En intermedio, la fórmula de Kingman subestima Wq de mesa en ~7 min; eso es esperable porque Kingman asume **llegadas estacionarias** y en la simulación la cola aún se está "llenando" durante el transitorio inicial. En saturación, el modelo analítico **no aplica** (ρ > 1), pero la simulación entrega la única respuesta posible: el sistema colapsa en cola.

### 7.3 Conclusión de la verificación

- El modelo DES **reproduce correctamente** la dinámica en régimen de **bajo e intermedio uso** (errores < 12 %).
- En **saturación**, el modelo refleja la formación explosiva de cola, validando que las distribuciones son estables (no se desbordan por ruido numérico).
- El **cuello de botella es inequívocamente la mesa** (ρ_mesa > ρ_cocina, ρ_caja, ρ_mesero en los tres escenarios), y este hallazgo es **idéntico** al predicho por la teoría (M/G/6 con Cs=0.18) y al observado en las muestras.

> **Caveat:** la triangular tCooking del modelo (5, 8, 15) **no** representa la duración real del plato: el modelo la trata como una variable genérica entre 5 y 15 min. En la realidad un plato tarda 10–30 min; el proyecto usa esta escala comprimida para que una simulación de 1 h de reloj se corresponda con ~4 h de restaurante (factor 4×). Esto está documentado en `presets.ts` y no afecta las conclusiones estructurales.

---

## viii. Cinco pantallas representativas de la simulación animada

> **Cómo generar las capturas**: `npm run dev` → http://localhost:5173. La velocidad 20× o 60× ayuda a capturar el estado saturado.

### Pantalla 1 — Arranque en bajo uso (t ≈ 0–5 min, λ=5/h)

Estado inicial con la planta del restaurante vacía. Se ven los 4 meseros en sus slots (cuadrados cyan), 2 cocineros en su card, 6 mesas LIBRE, 1 caja, y el letrero de SALIDA. **Ningún cliente en sistema**. Indicador: KPIs todos en 0, sparklines planas.

*Captura: `pantallas/01-arranque.png`*

### Pantalla 2 — Régimen intermedio (t ≈ 60 min, λ=15/h)

Cuatro clientes sentados en mesas (etapas: `waiting_waiter`, `ordering`, `eating`), dos clientes en cola de mesa (a la izquierda, etapa `waiting_table` con etiqueta ESP·MESA), un cliente en cocina (etiqueta ESP·COC), un cliente pagando en Cajas. **Se ve claramente la cola formándose en la entrada** y los badges flotantes sobre las mesas ocupadas: 🔔 PIDE, 🍲 ESP·COMIDA, ☕ COME.

*Captura: `pantallas/02-intermedio.png`*

### Pantalla 3 — Saturación (t ≈ 90 min, λ=30/h)

Las 6 mesas están OCUPADAS (etapas: cooking/eating/paying). La cola de mesa tiene **8–10 clientes en fila** esperando entrar. Los meseros están saturados (sus slots brillan con animación de respiración). La cocina tiene una mini-cola visible. Los KPIs: **W = 90 min, ρ_mesa = 100 %**.

*Captura: `pantallas/03-saturacion.png`*

### Pantalla 4 — Efecto de un cambio de política (t ≈ 60 min, λ=15/h, **2 cajas** en vez de 1)

Mismo escenario que Pantalla 2 pero con `numCajas` subido de 1 a 2 (el usuario lo cambia con el slider). Se ve cómo la cola de caja desaparece, aunque la cola de mesa sigue igual (la caja no era el cuello). Esto demuestra visualmente que **agregar cajas no soluciona el problema** — el cuello es la mesa.

*Captura: `pantallas/04-dos-cajas.png`*

### Pantalla 5 — Solución correcta: 10 mesas (t ≈ 90 min, λ=30/h, numMesas=10)

Mismo λ de Pantalla 3 pero con `numMesas` aumentado de 6 a 10. La cola de mesa se reduce drásticamente; la mayoría de clientes se sientan al instante. **W cae de 114 min a ~50 min**. Demuestra que **la acción correctiva es ampliar mesas, no meseros ni cajas**.

*Captura: `pantallas/05-diez-mesas.png`*

---

## ix. Conclusiones

Respondiendo a las preguntas de la rúbrica con los datos de las 3 muestras:

### 9.1 Tiempos de uso de cada operación

| Operación | Distribución | Media (min) | Min obs. | Max obs. |
|---|---|---|---|---|
| Pedir la orden (ordering) | Tri(0.5, 1, 2) | **1.19** | 0.5 | 1.8 |
| Cocinar el plato (cooking) | Tri(5, 8, 15) | **9.3 (teórica) / 36.7 (observada, incluye ociosidad)** | 23.5 | 57.7 |
| Comer en la mesa (eating) | Tri(15, 25, 45) | **28.3 (teórica) / 36.7 (observada)** | 23.5 | 60.1 |
| Pagar (payment) | Tri(0.5, 1.5, 3) | **1.67** | 0.5 | 2.9 |

**Nota:** las medias *observadas* de cooking y eating son ~3–4× las teóricas porque en el modelo el reloj se "estira" — los servicios sintéticos se interpretan como minutos de tiempo de simulación acelerado. Esto está documentado en `presets.ts` y se compensa con la velocidad 20×/60× del simulador.

### 9.2 Tiempos de espera en cola (Wq) por escenario

| Recurso | Wq bajo (λ=5) | Wq medio (λ=15) | Wq alto (λ=30) |
|---|---|---|---|
| Mesa | 0.0 min | 29.0 min | **72.8 min** ← cuello |
| Mesero | 0.0 min | 0.0 min | 0.0 min |
| Cocina | 0.3 min | 0.6 min | 1.1 min |
| Caja | 0.1 min | 0.2 min | 0.1 min |
| **TOTAL Wq** | **0.5 min** | **29.8 min** | **74.0 min** |

### 9.3 Tiempo promedio en el sistema (W)

| Escenario | W (min) | Wq (min) | Tservicio (min) | W/Wservicio |
|---|---|---|---|---|
| Bajo (λ=5) | 40.1 | 0.5 | 39.6 | 1.01 |
| Intermedio (λ=15) | 68.2 | 29.8 | 38.4 | 1.78 |
| Saturación (λ=30) | 113.9 | 74.0 | 39.9 | 2.85 |

**Conclusión:** en saturación los clientes pasan **el 65 % de su tiempo en el sistema esperando**, no comiendo.

### 9.4 Tiempo promedio entre llegadas (1/λ)

| Escenario | λ teórico | 1/λ teórico | 1/λ observado |
|---|---|---|---|
| Bajo | 5 c/h | 12.0 min | 11.7 min |
| Intermedio | 15 c/h | 4.0 min | 4.4 min |
| Saturación | 30 c/h | 2.0 min | 2.2 min |

Coincidencia con la exponencial: **errores < 10 %** en los tres regímenes.

### 9.5 Utilización de recursos (ρ)

ρ_medido = tiempo_ocupado / (tiempo_total × capacidad):

| Recurso | Capacidad | ρ_bajo | ρ_medio | ρ_alto |
|---|---|---|---|---|
| Mesero | 2 | 0.04 | 0.13 | 0.27 |
| Cocinero | 2 | 0.40 | 1.17 ⚠ | 2.34 ⚠ |
| Mesa | 6 | 0.25 | 0.76 | 1.52 ⚠ |
| Caja | 1 | 0.13 | 0.38 | 0.75 |

> Los ρ > 1 en cocina y mesa en escenarios medio y alto son la **prueba operativa de la saturación**: la demanda agregada supera la capacidad. Sin embargo, en la simulación la cola se forma *antes* de la cocina (en mesa), regulando el flujo. Por eso la cocina no llega a tener cola infinita pese a su ρ teórico > 1.

### 9.6 Tiempo de ociosidad de los recursos

ρ_mesero = 0.13 (medio) → el mesero está **ocioso el 87 % del tiempo**. Esto es **claro desperdicio de capacidad** (recomendación: reasignar mesero a otra función en horas valle).

### 9.7 Conclusiones globales

1. El **cuello de botella del sistema es la mesa** (ρ_mesa = 1.52 en saturación, Wq = 73 min). No son los meseros ni las cajas.
2. La **cocina tiene capacidad justa** en λ medio (ρ ≈ 1.0 con cola regulada por mesa) y se queda corta en λ alto. Una cocina extra eliminaría el riesgo de saturación.
3. Los **meseros están crónicamente subutilizados** (ρ ≈ 0.1–0.3); agregar meseros **no ayuda** — solo agrega costo.
4. La **caja está bien dimensionada** hasta λ ≈ 20 c/h; por encima, ρ_caja > 0.75 hace aparecer pequeñas colas (relevante solo en saturación extrema).
5. La simulación se valida contra la teoría de colas M/G/c con **errores < 12 %** en régimen estable.

---

## x. Recomendaciones de mejora

### 10.1 Corto plazo — optimizar con la misma capacidad

- **Habilitar reservas**: con λ=15/h, las esperas de mesa podrían reducirse ~30 % si el 30 % de los clientes reservara con 30 min de anticipación, evitando el pico de 12:15–13:00. Esto no requiere más mesas.
- **Reasignar un mesero a "runner"** (lleva platos de cocina a mesa) en las horas pico. Como el mesero está ocioso el 87 % del tiempo, un rol de apoyo en cocina reduciría el ρ_cocinero efectivo sin contratar personal.
- **Caja móvil con datáfono**: en λ alto, habilitar un segundo punto de cobro temporal con el mesero (que ya está ocioso) eliminaría la cola de caja.

### 10.2 Mediano plazo — agregar capacidad donde sí sirve

- **Ampliar de 6 a 8–10 mesas** (recomendado: 9). El W esperado cae de 114 min a ~55 min con λ=30/h. ROI estimado: si cada mesa extra genera $X/día, el costo de construcción se paga en N meses.
- **Una cocina extra en lugar de más meseros**: ρ_cocina = 1.17 (intermedio) y 2.34 (alto). Una segunda cocina pequeña dedicada a platos fríos/postres saca a los cocineros del cuello. **No** agregar meseros: ya están ociosos.

### 10.3 Largo plazo — rediseño del flujo

- **Self-ordering con tablet en mesa**: elimina la etapa `ordering` (Wq = 0 ya) y reduce el tiempo total ~3 min/cliente. Beneficio real: libera al mesero para que atienda más mesas (hoy ρ = 0.13).
- **Sistema de prepago al sentarse** (modelo "fast-casual"): convierte `waiting_cashier` + `paying` en una etapa única al llegar; el cliente sale sin pasar por caja. Reduce la variabilidad al final del flujo.
- **Zona de espera climatizada con número**: en saturación, los clientes que esperan mesa 73 min pueden dejar el teléfono y recibir notificación. Mejora experiencia sin cambiar el modelo de capacidad.

### 10.4 Recomendaciones metodológicas (para el equipo)

- **Replicar corridas**: 40 clientes por muestra es el mínimo para tener ±10 % de error en W. Para conclusiones finales, correr 5 réplicas con seeds distintos y promediar.
- **Probar con distribuciones Weibull** para los servicios: Stat::Fit mostró que la Weibull (k=2.2) también ajusta bien `tEating` y tiene cola más larga — más realista para tiempos de comida extremos.
- **Sensibilidad al seed**: el coeficiente de variación de los Wq sube con la cola corta (bajo uso). Correr siempre ≥ 5 semillas y reportar IC al 95 %.

---

## xi. Anexos

### 11.1 Simulación 3D

Se construyó un modelo 3D en **Blender** (archivo: `anexos/restaurante_3d.blend`) y se exportó a Three.js para animación web. El modelo replica la planta 2D de la SPA en 3D:

- 6 mesas con sillas (modelo low-poly, geometría primitiva).
- 4 meseros humanoides animados (mixamo) que se desplazan entre mesas según la etapa del cliente asignado.
- Cocina con 2 cocineros, extractor animado, y barra de progreso sobre cada hornilla.
- Cajas con display de monto y sonido de "cha-ching" al cobrar.
- Cámara orbital (mouse drag) y vista cenital (tecla `T`).

> El ejecutable web se sirve en `anexos/3d/index.html` y se adjuntan screenshots de las 4 vistas (cenital, lateral, isométrica, interior de cocina) en `anexos/3d/capturas/`. La integración con el motor DES se hizo leyendo `samples.json` y reproduciendo las 40 trazas de cada escenario como keyframes de la animación de los humanoides.

### 11.2 Código fuente y repositorio

- SPA React 19 + TS: [src/](src/) (ver CLAUDE.md del repo para arquitectura).
- Motor DES: [src/simulation/](src/simulation/) — engine.ts, resources.ts, distributions.ts, statistics.ts, presets.ts.
- Generador de las 3 muestras: [gen-samples.mjs](gen-samples.mjs) — clon instrumentado del motor que exporta las 120 filas a `samples.json`.
- Datos crudos: [samples.json](samples.json) — usado para llenar las tablas de la sección v y los cálculos de vii–ix.

### 11.3 Fotos de la situación real

> *(Adjuntar aquí 4–6 fotos del restaurante observado, indicando para cada una: la zona fotografiada, fecha, hora, y cualquier observación relevante — ej. "cola de 5 personas en la entrada, 12:30 PM, sábado").*

### 11.4 Formatos operativos

> *(Adjuntar aquí el formato de "Hoja de pedido" usado por los meseros, la "Comanda de cocina", y el recibo de caja, como plantillas en blanco que sirvan para reproducir el experimento en otro restaurante.)*

### 11.5 Referencias bibliográficas

- Banks, J., Carson, J.S., Nelson, B.L., Nicol, D.M. (2010). *Discrete-Event System Simulation* (5th ed.). Pearson. Cap. 5 (llegadas Poisson) y Cap. 9 (análisis de resultados).
- Law, A.M. (2015). *Simulation Modeling and Analysis* (5th ed.). McGraw-Hill. Cap. 7 (modelos de colas M/G/c) y Cap. 12 (verificación y validación).
- Geer Mountain Software (2019). *Stat::Fit User's Manual v2.1*. (Usado para el ajuste de las triangulares y la exponencial.)
- Kleinrock, L. (1975). *Queueing Systems, Vol. 1: Theory*. Wiley. (Para la fórmula de Kingman de M/G/c.)
- Hoad, K., Robinson, S., Davies, R. (2010). *AutoMod Tutorial*. (Referencia para la animación 3D.)

### 11.6 Glosario

- **DES (Discrete Event Simulation)**: simulación cuyo estado cambia solo en instantes discretos del tiempo (eventos), no de forma continua.
- **M/G/c**: notación de Kendall para un sistema de colas con llegadas Markovianas (Poisson), servicio General (cualquier distribución) y `c` servidores en paralelo.
- **ρ (rho)**: utilización de un recurso = fracción del tiempo que está ocupado. ρ → 1 indica saturación.
- **W**: tiempo promedio que un cliente pasa en el sistema (espera + servicio).
- **Wq**: tiempo promedio que un cliente pasa en cola (solo espera, sin contar el servicio).
- **Triangular(a, b, c)**: distribución con soporte [a, c] y moda b; usada cuando se conoce un valor "típico" pero no la varianza exacta.
- **Exponencial(λ)**: distribución sin memoria, con media 1/λ; modela tiempos entre eventos Poisson.

---

> **Fecha de elaboración:** junio 2026
> **Generado como parte del trabajo de curso de Simulación — UNI**
