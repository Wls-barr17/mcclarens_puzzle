# MacLaren's Puzzle

Juego de **tácticas de conversación** en 3D ambientado en un bar inspirado en MacLaren's (*How I Met Your Mother*).
Es un proyecto universitario: tiene una **versión web** jugable (Three.js) y la base de una **versión de escritorio** en Unreal Engine 5.

> **Aviso:** es un fan game no oficial, académico y sin ánimo de lucro. No está afiliado a 20th Television ni a Disney.
> Todos los modelos, animaciones, sonidos y textos son originales y se generan por código: no se usa audio, imágenes ni el parecido de los actores.

## Cómo se juega

Cada noche tienes un objetivo (un NPC del bar). Eliges un **líder** y un **wingman** del grupo, y cada uno aporta sus tácticas al mazo:

| Personaje | Estilo | Tácticas destacadas |
|---|---|---|
| Barney | Playbook y combos | *Have you met Ted?*, *Suit Up!*, *The Lorenzo Von Matterhorn*, *The SNASA* |
| Ted | Romance y friki | *Charla de arquitectura*, *El cuerno francés azul* |
| Marshall | Sinceridad: baja la sospecha | *Pregunta sincera*, *Bondad de Minnesota*, *¡Fudge!* |
| Lily | Estratega: revela rasgos ocultos | *Lectura de Lily*, *Celestina experta* |
| Robin | Sarcasmo y estilo | *But, um...*, *Let's Go to the Mall*, *Whisky de 25 años* |

- Cada táctica cuesta **Confianza** (3 por turno). Llena el **Interés** hasta 100 para ganar.
- Si la **Sospecha** llega a 100, o se acaba la **Paciencia**, te rechazan.
- Los NPCs tienen **rasgos** visibles y ocultos que multiplican o castigan cada tipo de táctica.
- El medidor **LEGEN… wait for it… DARY!** desata un movimiento especial.
- Cada noche tiene una **Slap Bet** opcional.

Atajos de teclado en la conversación: `1`–`4` jugar carta · `Enter` terminar turno · `L` Legendary.

## Estructura

```
design-data/        Datos de juego compartidos (los usan la web y Unreal)
  tactics.json        cartas del Playbook
  npcs.json           NPCs, rasgos y frases
  levels.json         noches, objetivos y apuestas
  characters.json     aspecto de cada personaje (para generar los modelos)
web/                Versión navegador (Vite + TypeScript + Three.js)
  src/game/           reglas puras + tests (rules.ts, rules.test.ts)
  src/assets/         generadores procedurales de personajes, animaciones y bar
  src/engine/         escena 3D, cámara, actores animados
  src/ui/             interfaz HTML
  scripts/            export-assets.ts → genera los .glb
  public/assets/      modelos .glb generados (bar + 16 personajes con 15 animaciones)
unreal/             Versión escritorio (UE 5, C++) — ver unreal/README.md
```

## Versión web

Requisitos: Node 22.18 o superior (probado con Node 24).

```powershell
cd web
npm install
npm run dev
```

Abre http://localhost:5173.

| Comando | Qué hace |
|---|---|
| `npm run dev` | Servidor de desarrollo |
| `npm test` | Tests de reglas y un bot que comprueba que cada noche se puede ganar (sirve para balancear) |
| `npm run assets` | Regenera los modelos `.glb` desde `design-data/characters.json` |
| `npm run build` | Build de producción en `web/dist` (rutas relativas: sirve para GitHub Pages o itch.io) |

### Cambiar el juego

- **Balance, cartas, NPCs o noches:** edita los JSON de `design-data/` y ejecuta `npm test` para ver el porcentaje de victorias por equipo.
- **Aspecto de un personaje:** edita `design-data/characters.json` y ejecuta `npm run assets`.
- **Sustituir los modelos por otros hechos en Blender:** exporta un `.glb` con el mismo nombre de archivo, los mismos nombres de nodo (`hips`, `torso`, `head`, `armL`, `foreArmL`...) y los mismos nombres de animación (`idle`, `talk`, `laugh`...). El escenario se coloca mediante los nodos vacíos del grupo `markers` del `.glb` del bar.

## Versión Unreal

Consulta [unreal/README.md](unreal/README.md).
