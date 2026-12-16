# MacLaren's Puzzle: versión Unreal Engine 5

Base en C++ de la versión de escritorio. Incluye la **misma lógica de juego** que la web (portada desde `web/src/game/rules.ts`)
y lee los **mismos datos** de `/design-data`. La escena, la UI y las animaciones se montan en el editor con Blueprints.

> Este código aún **no se ha compilado**: en la máquina donde se creó no hay Unreal instalado. Es C++ estándar de UE 5.4+,
> pero en la primera compilación puede hacer falta algún ajuste menor.

## Qué hay

| Archivo | Qué es |
|---|---|
| `MacLarensPuzzle.uproject` | Proyecto (UE 5.6; cambia `EngineAssociation` si usas otra versión) |
| `Source/MacLarensPuzzle/Public/MLPTypes.h` | Structs que reflejan los JSON (tácticas, NPCs, rasgos, noches) |
| `MLPGameData` | `GameInstanceSubsystem`: carga los JSON al arrancar |
| `MLPConversation` | Reglas del combate de conversación, expuestas a Blueprint con eventos |
| `sync-data.ps1` | Copia `/design-data/*.json` a `Content/Data` (necesario para empaquetar) |

## Puesta en marcha

1. Instala **Unreal Engine 5.4 o superior** y **Visual Studio 2022** con la carga de trabajo *Desarrollo de juegos con C++*.
2. Copia los datos:
   ```powershell
   .\sync-data.ps1
   ```
3. Clic derecho en `MacLarensPuzzle.uproject` → **Generate Visual Studio project files**. Después ábrelo y compila.
   En el editor, si falta `Content/Data`, los datos se leen directamente de `../design-data`.

## Importar los assets

Los modelos generados para la web están en `web/public/assets/`:

- `maclarens_bar.glb`: el bar completo. Incluye nodos vacíos (`spot_bar_npc`, `cam_bar`, `seat_booth_0`...) con las posiciones de juego.
- `characters/*.glb`: 16 personajes con 15 animaciones cada uno (`idle`, `talk`, `laugh`, `crossArms`, `nod`, `highFive`, `suitUp`, `drink`, `sing`, `think`, `facepalm`, `sit`, `sitTalk`, `cheer`, `sad`).

Arrástralos al Content Browser (UE 5 importa glTF con Interchange).

**Ojo con las animaciones:** los personajes están hechos de piezas rígidas animadas por nodos, sin esqueleto.
El bar y los props se importan bien tal cual. Para tener personajes animados en Unreal lo recomendable es:

1. Importar el `.glb` en **Blender**.
2. Crear un *Armature* con un hueso por nodo (`hips`, `torso`, `head`, `armL`...) y emparentar cada pieza a su hueso (*Parent → Bone*).
3. Hornear las acciones y exportar a FBX como **Skeletal Mesh + Animations**.

También es el momento de sustituirlos por personajes mejores (por ejemplo, modelados a mano o con MetaHuman para personajes **originales**, nunca para recrear a los actores).

## Montaje en el editor (Blueprints)

1. **Nivel:** coloca el bar y, en los puntos de los marcadores, `TargetPoint` o `CameraActor` con los mismos nombres.
2. **GameInstance:** `MLP Game Data` se crea solo. En Blueprint: *Get Game Instance Subsystem (MLP Game Data)* → *Get Levels*.
3. **Partida:** `Start Conversation (Data, LevelId, Lead, Wingman)` devuelve un objeto `MLP Conversation`.
   - Enlaza **On Card Played** para mostrar `Line` y `NpcLine`, reproducir la animación de la táctica (*Get Tactic → Anim*) y la reacción según `Bucket` (Great→laugh, Good→nod, Meh→think, Bad→crossArms).
   - Enlaza **On State Changed** para refrescar la UI (Interés, Sospecha, Paciencia, Mano, Legendary).
   - Enlaza **On Ended** para la pantalla de resultado (`Stars`, `Score`, `Bet Won`).
   - Los botones llaman a `Play Card(index)`, `End Turn` y `Play Legendary`.
4. **UI:** un *Widget* para la mano (4 cartas; usa `Preview Card` y `Card Display Name`) y otro para los medidores.

## Ideas para la versión de escritorio

- Cinemática del "LEGEN… wait for it… DARY!" con **Sequencer**.
- Lumen y luz volumétrica de bar; sincronización labial básica.
- Más noches y modo historia con el narrador del futuro.
- Guardado con `USaveGame`.
