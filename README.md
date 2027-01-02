<p align="left"> 
  <img src="https://github.com/DelBierzo/porcentaje_panadero/blob/main/custom_components/porcentaje_panadero/brand/icon.png" width="300" alt="Porcentaje Panadero Logo" />
</p>

<p align="center">

[![MARKETPLACE][marketplace-badge]][marketplace-link]
[![LICENCIA][license-badge]][license-link]
[![RELEASE][release-badge]][releases-link]
[![DOWNLOADS][downloads-badge]][releases-link]

</p>

## 🌐 Baker's Percentage

**Baker's Percentage** is an advanced custom integration for Home Assistant that turns your smart home into a professional bakery station. It dynamically scales flours, liquids, preferments, and extra ingredients based on bakers' percentages, targeting precise final dough weights. It features automated **Tang-Zhong** scaling with mixed-scald milk back-up, hidden liquid compensation (eggs/milk), Arrhenius proofing speed estimations, and secure native recipe persistence via Home Assistant Store.


### ✨ Features

* **Total Management:** Easily add, create, save, and modify your formulas from the interface.
* **Reactive Math Engine:** Enter the final dough mass (up to 50 kg). Watch net grams of flour, water, salt, yeast, and enriched ingredients recalculate instantly.
* **Tang-Zhong / Yudane Scalding:** Automated roux calculation at a 1:5 ratio. Automatically deducts flour and liquid from the main scale with a dynamic water/milk selector.
* **Smart Mixed-Scalding Shield:** If you choose a milk base for Tang-Zhong but the recipe runs out of dairy, the assistant automatically calculates and adds tap water to complete the mix without altering the final dough weight.
* **True Hydration Compensator:** Automatically discounts and balances hidden water content from beaten eggs and liquid milk in the mixing bowl.
* **Advanced Preferment Breakdown:** Native calculation models for Poolish, Biga, and Sourdough (refreshments, inoculums, and hydration) with dynamic net flour deduction.
* **Flour-to-Dough Ratio:** New advanced sensor that calculates and displays the exact percentage of total flour relative to the net dough weight.
* **Water Thermal Algorithm:** Calculates the ideal water temperature by crossing manual friction variables or syncing in real time with your physical Zigbee kitchen thermometer.
* **Dual-Way Thermal Algorithm:** Calculates the ideal kneading water temperature by constantly tracking your physical Zigbee kitchen thermometer, while independently estimating proofing time based on your chosen environment (live counter-top or manual chamber consign slider).
* **Exponential Biological Kinetics:** Integrates a proofing speed engine based on true Arrhenius (Van 't Hoff) thermodynamic curves. It yields highly accurate time predictions for both standard room fermentation (24°C) and extreme cold retardation in fridges (5°C) for extended dough maturations.
* **Recipes** Secure native recipes persistence via Home Assistant Store.
* **Preparation & Notes Notebook:** Save step-by-step preparation notes with Markdown formatting per recipe.
* **PDF Technical Sheet Export:** Directly download a `.pdf` file with the formula and preparation notes from the Control Panel.
* **JSON Backups & Import:** Export the selected formula or the full catalog to `.json`, and import individual recipes or full backups with automatic A–Z alphabetical sorting from the Control Panel.
* **Factory Reset:** Restore the original formula catalog from the Control Panel.
- **Dedicated Sidebar Panel:** Dedicated view in the Home Assistant sidebar with customizable collapsible sections.
- **Pieces × Weight Mode:** Reverse calculation in the calculator to define the number of pieces and individual unit weight.
- **Interactive Ingredient Checklist:** Tap ingredients in the Formula card to cross them off as you weigh them.
- **Stage Timer (`timer.porcentaje_panadero`):** Native Home Assistant timer supporting multiple stages/folds, restart persistence, synchronized on-screen alerts, and selective mobile push notifications for Android and iOS.


### ⚙️ Configuration Parameters

Define the **final dough weight** in grams and the rest of the calculation values in **percentages**.

* **Sourdough Inoculum:** The exact amount of active sourdough starter required to build the preferment based on the selected percentage.
* **Sourdough Hydration:** The percentage of water relative to flour in your mother sourdough culture.
* **Sourdough Percentage:** A percentage of 33.3% equals a traditional 1:1:1 feeding ratio (sourdough culture | flour | water).
* **Preferment Flour:** Specifies from which recipe flour the preferment portion will be subtracted (by default, it is deducted from Flour 1).
* **Thermal Control:** Manages the final dough temperature by crossing variables for ambient, flour, preferment, and mixer friction temperatures.


## 📥 Installation

[![OPEN IN HOME ASSISTANT](https://img.shields.io/badge/OPEN_IN_HOME_ASSISTANT-MARKETPLACE-18BCF2.svg?style=for-the-badge&logo=home-assistant&logoColor=white)](https://my.home-assistant.io/redirect/hacs_repository/?owner=DelBierzo&repository=porcentaje_panadero)

This way, all you need to do is add the **Porcentaje Panadero Card** to your dashboard.


#### Manual Installation:

1. Go to **Settings** ➔ **Marketplace**.
2. In the top right corner, select **Add from link**.
3. Paste the URL of this repository: `https://github.com/DelBierzo/porcentaje_panadero` (If prompted, select **Integration** and click **Add**).
4. Now search for the **Porcentaje Panadero** repository, and install it.
5. If it is not added automatically, make sure to add the corresponding resource:

	Settings > Dashboards > Resources

	ADD RESOURCE
	* **URL:** `/porcentaje_panadero_ui/porcentaje-panadero-card.js?v=6.0.2`
	* **Resource type:** JavaScript Module (`JavaScript Module`)


### Voice Automation (Alexa / Smart Speakers):

Add this YAML to a new automation to announce each completed stage:

```yaml
alias: "Baker's Percentage: Notification"
triggers:
  - trigger: timer.finished
    target:
      entity_id: timer.porcentaje_panadero
actions:
  - delay:
      milliseconds: 300
  - action: notify.send_message
    target:
      entity_id: notify.your_speaker
    data:
      message: >-
        {% set alerta = state_attr('timer.porcentaje_panadero', 'alerta_texto') or '' %}
        {% set es_en = 'Stage' in alerta %}
        {{ ("Baker's Percentage, " if es_en else "Porcentaje Panadero, ") ~ alerta }}
```


## 📝 Important notes on the physical temperature sensor and the sidebar panel

If during the initial setup wizard you configure a **physical temperature sensor** (Zigbee, Wi-Fi, etc.) instead of manual adjustment, please keep the following in mind:

* **For the ideal water temperature, the physical sensor reading ("actual" ambient temperature) is always used; however, for the proofing temperature, you have the option to switch between the physical sensor and manual adjustment, allowing you to choose a different location where you will carry out the dough fermentation.**

* **To switch to a different physical sensor or to show/hide the sidebar panel, go to:
Settings > Devices & services > Helpers (select any of the Baker's Percentage helpers, click the three-dot menu, Settings, and Baker's Percentage Options).**


## 🎛️ Lovelace UI

The integration automatically generates **79 native entities** and registers its own all-in-one card (**`Porcentaje Panadero Card`**).

#### 🔹 Visual Editor Setup

1. Click **Add Card** on your dashboard and search for **`Porcentaje Panadero Card`**.
2. Choose which of the **6 modules** you want to display from the dropdown menu:
   * **Formula**: Net calculated weights for scalding, preferment, and final kneading.
   * **Baker's Percentage Calculator**: Interactive sliders for total dough weight, flours, hydration, preferments, and extras.
   * **Thermal Control**: Mixing water temperature calculation and proofing time estimation.
   * **Quick Calc / Summary / Timer**: Auxiliary percentage calculator on total flour, consolidated summary of total grams and percentages, and stage/folds timer.
   * **Control Panel**: Saved formulas manager and flour inventory database.
   * **Preparation / Notes**: Step-by-step recipe notes with Markdown formatting.
3. Repeat these steps to add the remaining modules!

4. Another option is to add the panel to the sidebar, where you will see all the cards displayed.
   
---

### 🛠 Contributions & Community Recipes

- In the root of this repository you will find the [Recipes](https://github.com/DelBierzo/porcentaje_panadero/tree/main/Recipes) folder containing individual `.json` files ready to download and import from the **Control Panel**.
- If you would like to share your own formulas with the community, open a *Pull Request* adding your `.json` file to the matching language folder.
- If you have any ideas or improvements, you are also welcome to open a *Pull Request* or report a *bug*.

---

### 📸 Screenshots
<p align="center">
  <img src="images/cap_bas.png" width="100%" alt="Tarjetas">
</p>


## 🌐 Porcentaje Panadero

Herramienta avanzada para calcular masas de pan basada en el porcentaje panadero, diseñada para integrarse de forma nativa en tu panel de Home Assistant.


### ✨ Características

* **Gestión Total:** Añade, crea, guarda y modifica tus fórmulas fácilmente desde la interfaz.
* **Motor Matemático Reactivo:** Introduce la cantidad de masa final (hasta 50 kg) y observa cómo se recalculan al milisegundo los gramos netos de harinas, agua, sal, levaduras e ingredientes enriquecidos.
* **Escaldado Oriental Tang-Zhong / Yudane:** Automatización del engrudo en relación 1:5 descontando la harina y el líquido de la báscula principal con selector dinámico de agua o leche.
* **Escudo Inteligente de Escaldado Mixto:** Si seleccionas base leche para el Tang-Zhong pero la receta se queda sin existencias lácteas, el asistente calcula e inyecta de forma automática agua del grifo a mayores para completar el cazo sin descuadrar la masa final.
* **Compensador de Hidratación Real:** Descuenta y equilibra de forma automática el porcentaje de agua oculta que introducen los huevos batidos y la leche líquida en el bol de amasar.
* **Desglose de Prefermentos Avanzado:** Modelos de cálculo nativos para Poolish, Biga y Masa Madre (refrescos, inóculos e hidrataciones) con asignación y descuento dinámico de harinas netas.
* **Ratio Harina sobre Masa:** Nuevo sensor avanzado que calcula y expone el porcentaje real de la harina total respecto al peso neto de la masa en el bol.
* **Algoritmo Térmico del Agua:** Calcula la temperatura ideal del agua de amasado cruzando variables manuales de fricción o enlazándose en tiempo real a tu termómetro Zigbee físico de la cocina.
* **Algoritmo Térmico de Doble Vía:** Calcula la temperatura ideal del agua de amasado monitorizando de forma constante tu cocina (vía termómetro físico Zigbee), mientras que el tiempo de fermentación se calcula de forma independiente según el entorno elegido (encimera real o slider manual para consigna de cámara).
* **Cinética Biológica Exponencial:** Integra un motor de estimación de levado basado en las curvas termodinámicas reales de Arrhenius (Van 't Hoff). Ofrece predicciones exactas tanto a temperatura ambiente estándar de obrador (24°C) como en aletargamiento de frío extremo en nevera (5°C) para fermentaciones prolongadas.
* **Recetas** Asegura la persistencia de recetas nativas a través de Home Assistant Store.
* **Cuaderno de Elaboración y Notas:** Guarda el paso a paso de cada receta o notas con formato Markdown.
* **Exportación de Ficha Técnica en PDF:** Descarga directamente un archivo `.pdf` con la fórmula y notas de elaboración, desde el Panel de Control.
* **Copias de Seguridad e Importación (JSON):** Exporta la fórmula seleccionada o el catálogo completo en `.json`, e importa recetas individuales o copias completas ordenándose automáticamente de la A a la Z, desde el Panel de Control.
* **Restauración de Fábrica:** Restaura el catálogo original de fórmulas desde el Panel de Control.
* **Panel Lateral Dedicado:** Vista en la barra lateral de Home Assistant con desplegables personalizados.
* **Modo Piezas × Peso:** Cálculo inverso en la calculadora para definir número de unidades y peso individual.
* **Lista de Ingredientes Interactiva:** Posibilidad de tachar los ingredientes con un toque en la tarjeta Fórmula.
* **Temporizador:** (timer.porcentaje_panadero) Con soporte para múltiples repeticiones/pliegues, supervivencia a reinicios de Home Assistant, alertas sincronizadas en pantalla y notificaciones push selectivas para móviles Android/iOS.


### ⚙️ Parámetros de Configuración

Define en gramos la cantidad de **masa final** que deseas y, en **porcentaje**, el resto de los valores del cálculo.

* **Inóculo de Masa Madre:** Cantidad exacta de masa madre activa necesaria para iniciar el prefermento según el porcentaje seleccionado.
* **Hidratación de Masa Madre:** Porcentaje de agua respecto a la harina en tu masa madre de reserva.
* **Porcentaje de Masa Madre:** Un porcentaje del 33.3% equivale a una proporción 1:1:1 (masa madre | harina | agua) del refresco tradicional.
* **Harina del Prefermento:** Indica de cuál de las harinas de la receta se restará la cantidad destinada al prefermento (por defecto, se descuenta de la Harina 1).
* **Control Térmico:** Control de la temperatura final de la masa cruzando ambiente, harina, prefermento y fricción de la amasadora.


## 📥 Instalación

[![ABRIR EN HOME ASSISTANT](https://img.shields.io/badge/ABRIR_EN_HOME_ASSISTANT-MARKETPLACE-18BCF2.svg?style=for-the-badge&logo=home-assistant&logoColor=white)](https://my.home-assistant.io/redirect/hacs_repository/?owner=DelBierzo&repository=porcentaje_panadero)

De este modo no tienes mas que añadir la tarjeta Porcentaje Panadero Card a tu panel de control.


#### Instalación manual:

1. Ve a **Configuración** ➔ **Marketplace**.
2. En la esquina superior derecha selecciona **Añadir desde enlace**.
3. Pega la URL de este repositorio: `https://github.com/DelBierzo/porcentaje_panadero` (Si te pregunta, selecciona **Integración** y haz clic en **Añadir**).
4. Ahora busca el repositorio **Porcentaje Panadero**, e instala.
5. Si no se añade automáticamente, asegúrate de añadir el recurso correspondiente:

	Configuración > Paneles > Recursos

	AÑADIR RECURSO
	* **URL:** `/porcentaje_panadero_ui/porcentaje-panadero-card.js?v=6.0.2`
	* **Tipo de recurso:** Módulo JavaScript (`JavaScript Module`)


### Automatización de voz (Alexa / altavoces inteligentes):

Añade este YAML en una nueva automatización para anunciar cada etapa completada:

```
alias: "Porcentaje Panadero: Notificación"
triggers:
  - trigger: timer.finished
    target:
      entity_id: timer.porcentaje_panadero
actions:
  - delay:
      milliseconds: 300
  - action: notify.send_message
    target:
      entity_id: notify.tu_altavoz
    data:
      message: >-
        {% set alerta = state_attr('timer.porcentaje_panadero', 'alerta_texto') or '' %}
        {% set es_en = 'Stage' in alerta %}
        {{ ("Baker's Percentage, " if es_en else "Porcentaje Panadero, ") ~ alerta }}
```


## 📝 Notas importantes sobre el sensor físico de temperatura y el panel en la barra lateral

Si durante la instalación inicial del asistente configuras un **sensor de temperatura físico** (Zigbee, Wi-Fi, etc.) en lugar del ajuste manual, ten en cuenta lo siguiente:

* **Para la temperatura ideal del agua siempre se tiene en cuenta la lectura del sensor físico (temperatura ambiente «real»); en cambio, para la temperatura de levado tienes la opción de alternar entre el sensor físico y el ajuste manual, permitiéndote elegir otro lugar donde llevar a cabo la fermentación de la masa.**

* **Para cambiar el sensor físico por otro ó poner/quitar el panel en la barra lateral, tienes que ir a:
Configuración > Dispositivos y servicios > Ayudantes (seleccionar uno de los ayudantes de porcentaje panadero, en los 3 puntitos, Configuración y Opciones de Porcentaje Panadero.**


## 🎛️ Interfaz Visual (Lovelace)

La integración genera de forma automática **79 entidades nativas** y registra su propia tarjeta todo-en-uno (**`Porcentaje Panadero Card`**).

#### 🔹 Configuración desde el Editor Visual

1. Pulsa en **Añadir tarjeta** en tu panel de control y busca **`Porcentaje Panadero Card`**.
2. Elige en el desplegable cuál de los **6 módulos** quieres mostrar:
   * **Fórmula**: Pesos netos calculados para el escaldado, prefermento y amasado final.
   * **Calculadora Porcentaje Panadero**: Ajuste interactivo de peso total, harinas, hidratación, prefermentos y extras.
   * **Control Térmico**: Cálculo de temperatura del agua de amasado y estimación del tiempo de levado.
   * **Cálculo Rápido / Resumen / Temporizador**: Calculadora auxiliar de porcentaje sobre la harina total, resumen consolidado de gramos y porcentajes totales, y temporizador de etapas/pliegues.
   * **Panel de Control**: Gestión de fórmulas guardadas y base de datos de harinas.
   * **Elaboración / Notas**: Apuntes paso a paso de cada receta o notas con soporte Markdown.
3. Repite los pasos para añadir los módulos restantes!

4. Otra opción, es poner el panel en la barra lateral, donde veras reflejadas todas las tarjetas.
	
---

### 🛠 Contribuciones y Recetario Comunitario

- En la raíz de este repositorio encontrarás la carpeta [Recetas](https://github.com/DelBierzo/porcentaje_panadero/tree/main/Recetas) en formato individual `.json` lista para descargar e importar desde el **Panel de Control**.
- Si quieres compartir tus propias fórmulas con la comunidad, abre un *Pull Request* añadiendo tu archivo `.json` en la carpeta del idioma correspondiente.
- Si tienes alguna idea o mejora, también eres bienvenido a abrir un *Pull Request* o reportar un *error*.

---

Developed with 🥖 & ☕ by **[@DelBierzo](https://github.com/DelBierzo)**.

<!------>

[marketplace-badge]: https://img.shields.io/badge/HOME_ASSISTANT-MARKETPLACE-blue.svg?style=flat
[marketplace-link]: https://github.com/hacs/integration
[downloads-badge]: https://img.shields.io/github/downloads/DelBierzo/porcentaje_panadero/total?style=flat&label=DOWNLOADS&color=green&cacheSeconds=1800
[release-badge]: https://img.shields.io/github/v/release/DelBierzo/porcentaje_panadero?style=flat&label=RELEASE&color=orange
[releases-link]: https://github.com/DelBierzo/porcentaje_panadero/releases
[license-badge]: https://img.shields.io/github/license/DelBierzo/porcentaje_panadero?style=flat&label=LICENSE&color=red
[license-link]: https://github.com/DelBierzo/porcentaje_panadero/blob/main/LICENSE
