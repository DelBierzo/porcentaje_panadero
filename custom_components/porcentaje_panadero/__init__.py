import os
import asyncio
import logging
import json
from pathlib import Path
import voluptuous as vol
from homeassistant.core import HomeAssistant, ServiceCall, Event, SupportsResponse, callback
from homeassistant.config_entries import ConfigEntry
from homeassistant.exceptions import ServiceValidationError
from homeassistant.const import Platform, EVENT_HOMEASSISTANT_STARTED
from aiohttp import web
from homeassistant.components.http import StaticPathConfig, HomeAssistantView
from homeassistant.components.frontend import add_extra_js_url
from homeassistant.components.lovelace.resources import ResourceStorageCollection
from homeassistant.helpers.storage import Store
from homeassistant.helpers.dispatcher import async_dispatcher_send
from homeassistant.helpers import category_registry as cr, entity_registry as er
from homeassistant.components import frontend, panel_custom
import homeassistant.helpers.config_validation as cv
from datetime import timedelta

from .button import (
    obtener_tipo_levadura_actual,
    establecer_tipo_levadura_actual,
    ID_BOTON_LEVADURA,
    obtener_base_tz_actual,
    establecer_base_tz_actual,
    ID_BOTON_TANG_ZHONG
)
from .const import DOMAIN, RECETA_ACTIVA_MEMORIA

CONFIG_SCHEMA = cv.config_entry_only_config_schema(DOMAIN)
_LOGGER = logging.getLogger(__name__)

PLATFORMS = [
    Platform.SENSOR,
    Platform.NUMBER,
    Platform.SELECT,
    Platform.SWITCH,
    Platform.TEXT,
    Platform.BUTTON,
]

STORAGE_KEY_FORMULAS = "porcentaje_panadero_formulas"
STORAGE_KEY_HARINAS = "porcentaje_panadero_harinas"
STORAGE_KEY_SESION = "porcentaje_panadero_sesion"
STORAGE_VERSION = 1


async def async_setup(hass: HomeAssistant, config: dict) -> bool:
    """Configuración inicial por archivo YAML (mantenida por compatibilidad)."""
    return True


async def async_setup_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Configura la integración de forma oficial desde la interfaz de Ajustes."""
    _LOGGER.info("Inicializando cerebro de Porcentaje Panadero.")

    store_formulas = Store(hass, STORAGE_VERSION, STORAGE_KEY_FORMULAS)
    store_harinas = Store(hass, STORAGE_VERSION, STORAGE_KEY_HARINAS)

    data_formulas = await store_formulas.async_load()
    listado_harinas = await store_harinas.async_load()

    if data_formulas is None:
        _LOGGER.info("Rellenando catálogo inicial de fórmulas pizzeras.")
        data_formulas = {
            "baguettes_con_66%_poolish": {
                "masa_final_objetivo": 900.0,
                "harina_1": 100.0,
                "harina_2": 0.0,
                "harina_3": 0.0,
                "harina_1_nombre": "VILLAMAYOR F.GALICIA W220",
                "harina_2_nombre": "HARINA 2",
                "harina_3_nombre": "HARINA 3",
                "agua_hidratacion": 66.0,
                "sal": 2.0,
                "levadura": 0.36,
                "tipo_levadura": "seca",
                "prefermento": 66.0,
                "tipo_de_prefermento": "poolish",
                "inoculo_masa_madre": 33.3,
                "hidratacion_masa_madre": 100.0,
                "harina_para_prefermento": "harina 1",
                "levadura_prefermento": 0.21,
                "tang_zhong": 0.0,
                "base_tang_zhong": "agua",
                "habilitar_ingredientes_extras": False,
                "malta": 0.0,
                "azucar": 0.0,
                "aove": 0.0,
                "mantequilla": 0.0,
                "leche_en_polvo": 0.0,
                "leche_liquida": 0.0,
                "huevo": 0.0,
                "calcular_hidratacion_real": False,
                "notas": "### POOLISH:\nDisuelve la levadura en el agua, añade la harina y revuelve hasta que esté homogéneo. Tapa el bol con un plástico y déjalo reposar de 12 a 16 horas a unos 21 °C.\n\n### AMASADO:\nIncorpora todos los ingredientes a la cubeta de la amasadora, incluido el Poolish. En una amasadora espiral, amasa en primera velocidad durante 3 minutos para mezclar los ingredientes. Acaba el amasado a segunda velocidad durante 3 o 4 minutos. La masa debería estar flexible y moderadamente blanda. La temperatura ideal de la masa es de 24 °C.\n\n### FERMENTACIÓN EN BLOQUE:\n2 horas.\n\n### PLIEGUES:\nPliega la masa una vez cada hora.\n\n### DIVISIÓN Y FORMADO:\nDivide la masa en piezas de 300 g. Boléalas suavemente con forma redonda y déjalas reposar, con el pliegue hacia arriba, cubiertas con un plástico sobre la mesa un poco enharinada. Cuando la masa se haya relajado lo suficiente (de 10 a 30 minutos, dependiendo de la intensidad del boleado) forma baguettes largas, finas y elegantes. Colócalas en telas de lino plegadas, dejando suficiente espacio entre ellas para que puedan expandirse sin desgarrarse durante la fermentación final. Tapa las piezas con lino y plástico para protegerlas de las corrientes de aire y evitar que se forme una costra en su superficie.\n\n### FERMENTACIÓN FINAL:\nDe 1 hora a 1 hora y media a 24 °C.\n\n### HORNEADO:\nCon vapor normal, a 240 °C durante 26 a 28 minutos.\n",
                "modo_piezas": True,
                "num_piezas": 3,
                "peso_pieza": 300
            },
            "barra_artesana_h75%": {
                "masa_final_objetivo": 400.0,
                "harina_1": 80.0,
                "harina_2": 20.0,
                "harina_3": 0.0,
                "harina_1_nombre": "VILLAMAYOR F.GALICIA W220",
                "harina_2_nombre": "REYES HR GALEGA",
                "harina_3_nombre": "HARINA 3",
                "agua_hidratacion": 75.0,
                "sal": 2.0,
                "levadura": 2.0,
                "tipo_levadura": "fresca",
                "prefermento": 0.0,
                "tipo_de_prefermento": "poolish",
                "inoculo_masa_madre": 33.3,
                "hidratacion_masa_madre": 100.0,
                "harina_para_prefermento": "harina 1",
                "levadura_prefermento": 0.6,
                "tang_zhong": 0.0,
                "base_tang_zhong": "agua",
                "habilitar_ingredientes_extras": False,
                "malta": 0.0,
                "azucar": 0.0,
                "aove": 0.0,
                "mantequilla": 0.0,
                "leche_en_polvo": 0.0,
                "leche_liquida": 0.0,
                "huevo": 0.0,
                "calcular_hidratacion_real": False
            },
            "chapata": {
                "masa_final_objetivo": 800.0,
                "harina_1": 78.0,
                "harina_2": 22.0,
                "harina_3": 0.0,
                "harina_1_nombre": "REYES HR6 W370-W400",
                "harina_2_nombre": "REYES HR GALEGA PEDRA",
                "harina_3_nombre": "HARINA 3",
                "agua_hidratacion": 90.0,
                "sal": 2.0,
                "levadura": 0.12,
                "tipo_levadura": "seca",
                "prefermento": 20.0,
                "tipo_de_prefermento": "masa madre",
                "inoculo_masa_madre": 33.3,
                "hidratacion_masa_madre": 100.0,
                "harina_para_prefermento": "harina 1",
                "levadura_prefermento": 0.2,
                "tang_zhong": 0.0,
                "base_tang_zhong": "agua",
                "habilitar_ingredientes_extras": False,
                "malta": 0.0,
                "azucar": 0.0,
                "aove": 0.0,
                "mantequilla": 0.0,
                "leche_en_polvo": 0.0,
                "leche_liquida": 0.0,
                "huevo": 0.0,
                "calcular_hidratacion_real": False
            },
            "hogaza_tradicional_h90%": {
                "masa_final_objetivo": 1200.0,
                "harina_1": 40.0,
                "harina_2": 40.0,
                "harina_3": 20.0,
                "harina_1_nombre": "REYES HR6 W370-W400",
                "harina_2_nombre": "REYES HRR +W400",
                "harina_3_nombre": "REYES HR GALEGA",
                "agua_hidratacion": 90.0,
                "sal": 2.0,
                "levadura": 1.5,
                "tipo_levadura": "fresca",
                "prefermento": 0.0,
                "tipo_de_prefermento": "poolish",
                "inoculo_masa_madre": 33.3,
                "hidratacion_masa_madre": 100.0,
                "harina_para_prefermento": "harina 1",
                "levadura_prefermento": 0.6,
                "tang_zhong": 0.0,
                "base_tang_zhong": "agua",
                "habilitar_ingredientes_extras": False,
                "malta": 0.0,
                "azucar": 0.0,
                "aove": 0.0,
                "mantequilla": 0.0,
                "leche_en_polvo": 0.0,
                "leche_liquida": 0.0,
                "huevo": 0.0,
                "calcular_hidratacion_real": False
            },
            "pan_de_hamburguesa_clásica": {
                "masa_final_objetivo": 570.0,
                "harina_1": 100.0,
                "harina_2": 0.0,
                "harina_3": 0.0,
                "harina_1_nombre": "HARINA FUERZA",
                "harina_2_nombre": "HARINA 2",
                "harina_3_nombre": "HARINA 3",
                "agua_hidratacion": 60.0,
                "sal": 2.0,
                "levadura": 1.67,
                "tipo_levadura": "seca",
                "prefermento": 0.0,
                "tipo_de_prefermento": "poolish",
                "inoculo_masa_madre": 33.3,
                "hidratacion_masa_madre": 100.0,
                "harina_para_prefermento": "harina 1",
                "levadura_prefermento": 0.0,
                "tang_zhong": 0.0,
                "base_tang_zhong": "agua",
                "habilitar_ingredientes_extras": True,
                "malta": 0.0,
                "azucar": 6.0,
                "aove": 0.0,
                "mantequilla": 10.0,
                "leche_en_polvo": 2.0,
                "leche_liquida": 0.0,
                "huevo": 0.0,
                "calcular_hidratacion_real": False,
                "notas": "* Sistema directo: amasar, dividir, bolear, fermentar y hornear.\n\n* El agua y la mantequilla, que estén frías.\n\n* Se mezclan todos los ingredientes, menos la mantequilla que se añade a lo último.\n\n* Cuando este todo bien mezclado, añadimos la mantequilla y empezamos amasando hasta que se haya absorbido toda la mantequilla.\n> Pasaras de un engrudo a una masa con un aspecto perfecto.\n\n* Para pintarlos mezclamos 2 pizcas de azúcar, 1 de sal y 50ml de leche (para 6 - 12 piezas).\n\n* Dejar los bollos fermentar hasta que dupliquen su tamaño.\n\n* Horno precaliente 185ºC-190ºC - 12/15 minutos.\n",
                "modo_piezas": True,
                "num_piezas": 6,
                "peso_pieza": 95
            },
            "pan_de_hamburguesa_con_leche_y_huevo": {
                "masa_final_objetivo": 570.0,
                "harina_1": 100.0,
                "harina_2": 0.0,
                "harina_3": 0.0,
                "harina_1_nombre": "HARINA FUERZA",
                "harina_2_nombre": "HARINA 2",
                "harina_3_nombre": "HARINA 3",
                "agua_hidratacion": 16.7,
                "sal": 2.0,
                "levadura": 1.67,
                "tipo_levadura": "seca",
                "prefermento": 0.0,
                "tipo_de_prefermento": "poolish",
                "inoculo_masa_madre": 33.3,
                "hidratacion_masa_madre": 100.0,
                "harina_para_prefermento": "harina 1",
                "levadura_prefermento": 0.0,
                "tang_zhong": 0.0,
                "base_tang_zhong": "agua",
                "habilitar_ingredientes_extras": True,
                "malta": 0.0,
                "azucar": 10.0,
                "aove": 0.0,
                "mantequilla": 7.0,
                "leche_en_polvo": 0.0,
                "leche_liquida": 33.4,
                "huevo": 16.7,
                "calcular_hidratacion_real": False,
                "notas": "En un bol ponemos la harina, el agua, la leche, el azúcar, el huevo, la sal, amasamos por 4-5 minutos, añadimos la mantequilla y amasamos por 6-7 minutos más hasta que se suelte del bol.\n\nUntamos un recipiente con aceite de girasol, metemos la masa, tapamos con papel film dejamos reposar 45 minutos a 24°, pasado este tiempo desgasificamos repetimos el proceso pasados 30 minutos esta vez.\n\nPasado este tiempo, desgasificamos, dividimos en porciones de 95g, boleamos y colocamos las porciones en un molde untado con aceite de girasol, pincelamos las porciones también con aceite de girasol.\n\nDejamos reposar 40 minutos a 24°.\n\nMuy suavemente, para que no bajen pincelamos, con huevo batido y una pizca de leche, finalmente añadimos las semillas de sésamo.\n\nPrecalentar el horno 160°, hornear 25 minutos.\n",
                "modo_piezas": True,
                "num_piezas": 6,
                "peso_pieza": 95
            },
            "pan_de_molde": {
                "masa_final_objetivo": 950.0,
                "harina_1": 52.0,
                "harina_2": 48.0,
                "harina_3": 0.0,
                "harina_1_nombre": "VILLAMAYOR F.GALICIA W220",
                "harina_2_nombre": "REYES HR6 W370-W400",
                "harina_3_nombre": "HARINA 3",
                "agua_hidratacion": 60.0,
                "sal": 1.8,
                "levadura": 2.5,
                "tipo_levadura": "fresca",
                "prefermento": 0.0,
                "tipo_de_prefermento": "poolish",
                "inoculo_masa_madre": 33.3,
                "hidratacion_masa_madre": 100.0,
                "harina_para_prefermento": "harina 1",
                "levadura_prefermento": 0.0,
                "tang_zhong": 0.0,
                "base_tang_zhong": "agua",
                "habilitar_ingredientes_extras": True,
                "malta": 0.0,
                "azucar": 2.5,
                "aove": 0.0,
                "mantequilla": 5.0,
                "leche_en_polvo": 5.0,
                "leche_liquida": 0.0,
                "huevo": 0.0,
                "calcular_hidratacion_real": False,
                "notas": "### AMASADO:\nIncorpora todos los ingredientes a la cubeta de la amasadora. En una amasadora espiral, amasa a primera velocidad durante 3 minutos para mezclar los ingredientes, y después a segunda velocidad durante 3 o 3,5 minutos. La masa debería tener una consistencia intermedia. La temperatura ideal de la masa es de 25 a 26 °C.\n\n### FERMENTACIÓN EN BLOQUE: \n2 horas. Pliega la masa una vez, al cabo de 1 hora de fermentación.\n\n### FORMADO:\nEsta fórmula es para un molde con tapa de 32,5 × 10,5 × 12 cm, el peso de masa es de 950 g. Unta el molde y la tapa con aceite. Bolea la masa en redondo. Déjala reposar sobre la mesa sin harina, cubierta con plástico. Tras 10 o 15 minutos, cuando la masa esté relajada, forma la pieza en forma de cilindro sin puntas en los extremos. Colócala en el molde, pon la tapa y fermenta, durante 1 hora y media a 24 °C.\n\n### COCCIÓN:\nCuando la masa esté a 1 cm del borde del molde, asegúrate de que la tapa este bien cerrada, mete el molde al horno a 205°C.\nComo el molde está tapado, no hay que usar vapor en el horno. Cuece durante 45 minutos. Saca el pan del molde en cuanto sea posible. Si lo dejas permanecer en el molde, se humedecerá por la condensación."
            },
            "pizza_detroit": {
                "masa_final_objetivo": 520.0,
                "harina_1": 100.0,
                "harina_2": 0.0,
                "harina_3": 0.0,
                "harina_1_nombre": "HARINA GRAN FUERZA",
                "harina_2_nombre": "HARINA 2",
                "harina_3_nombre": "HARINA 3",
                "agua_hidratacion": 73.0,
                "sal": 2.0,
                "levadura": 1.0,
                "tipo_levadura": "seca",
                "prefermento": 0.0,
                "tipo_de_prefermento": "poolish",
                "inoculo_masa_madre": 33.3,
                "hidratacion_masa_madre": 100.0,
                "harina_para_prefermento": "harina 1",
                "levadura_prefermento": 0.0,
                "tang_zhong": 0.0,
                "base_tang_zhong": "agua",
                "habilitar_ingredientes_extras": True,
                "malta": 0.0,
                "azucar": 0.0,
                "aove": 2.5,
                "mantequilla": 0.0,
                "leche_en_polvo": 0.0,
                "leche_liquida": 0.0,
                "huevo": 0.0,
                "calcular_hidratacion_real": False
            },
            "pizza_napolitana": {
                "masa_final_objetivo": 280.0,
                "harina_1": 100.0,
                "harina_2": 0.0,
                "harina_3": 0.0,
                "harina_1_nombre": "HARINA FUERZA",
                "harina_2_nombre": "HARINA 2",
                "harina_3_nombre": "HARINA 3",
                "agua_hidratacion": 60.0,
                "sal": 2.5,
                "levadura": 0.2,
                "tipo_levadura": "fresca",
                "prefermento": 0.0,
                "tipo_de_prefermento": "poolish",
                "inoculo_masa_madre": 33.3,
                "hidratacion_masa_madre": 100.0,
                "harina_para_prefermento": "harina 1",
                "levadura_prefermento": 0.0,
                "tang_zhong": 0.0,
                "base_tang_zhong": "agua",
                "habilitar_ingredientes_extras": False,
                "malta": 0.0,
                "azucar": 0.0,
                "aove": 0.0,
                "mantequilla": 0.0,
                "leche_en_polvo": 0.0,
                "leche_liquida": 0.0,
                "huevo": 0.0,
                "calcular_hidratacion_real": False
            },
            "pizza_new_york": {
                "masa_final_objetivo": 300.0,
                "harina_1": 100.0,
                "harina_2": 0.0,
                "harina_3": 0.0,
                "harina_1_nombre": "HARINA GRAN FUERZA",
                "harina_2_nombre": "HARINA 2",
                "harina_3_nombre": "HARINA 3",
                "agua_hidratacion": 62.0,
                "sal": 2.0,
                "levadura": 0.4,
                "tipo_levadura": "seca",
                "prefermento": 0.0,
                "tipo_de_prefermento": "poolish",
                "inoculo_masa_madre": 33.3,
                "hidratacion_masa_madre": 100.0,
                "harina_para_prefermento": "harina 1",
                "levadura_prefermento": 0.0,
                "tang_zhong": 0.0,
                "base_tang_zhong": "agua",
                "habilitar_ingredientes_extras": True,
                "malta": 0.0,
                "azucar": 1.5,
                "aove": 2.0,
                "mantequilla": 0.0,
                "leche_en_polvo": 0.0,
                "leche_liquida": 0.0,
                "huevo": 0.0,
                "calcular_hidratacion_real": False
            },
            "pizza_romana_alla_pala": {
                "masa_final_objetivo": 500.0,
                "harina_1": 100.0,
                "harina_2": 0.0,
                "harina_3": 0.0,
                "harina_1_nombre": "HARINA GRAN FUERZA",
                "harina_2_nombre": "HARINA 2",
                "harina_3_nombre": "HARINA 3",
                "agua_hidratacion": 75.0,
                "sal": 2.5,
                "levadura": 0.8,
                "tipo_levadura": "seca",
                "prefermento": 0.0,
                "tipo_de_prefermento": "poolish",
                "inoculo_masa_madre": 33.3,
                "hidratacion_masa_madre": 100.0,
                "harina_para_prefermento": "harina 1",
                "levadura_prefermento": 0.0,
                "tang_zhong": 0.0,
                "base_tang_zhong": "agua",
                "habilitar_ingredientes_extras": True,
                "malta": 0.0,
                "azucar": 0.0,
                "aove": 3.0,
                "mantequilla": 0.0,
                "leche_en_polvo": 0.0,
                "leche_liquida": 0.0,
                "huevo": 0.0,
                "calcular_hidratacion_real": False
            },
            "pizza_romana_tonda": {
                "masa_final_objetivo": 250.0,
                "harina_1": 100.0,
                "harina_2": 0.0,
                "harina_3": 0.0,
                "harina_1_nombre": "HARINA MEDIA FUERZA",
                "harina_2_nombre": "HARINA 2",
                "harina_3_nombre": "HARINA 3",
                "agua_hidratacion": 55.0,
                "sal": 2.5,
                "levadura": 0.8,
                "tipo_levadura": "seca",
                "prefermento": 0.0,
                "tipo_de_prefermento": "poolish",
                "inoculo_masa_madre": 33.3,
                "hidratacion_masa_madre": 100.0,
                "harina_para_prefermento": "harina 1",
                "levadura_prefermento": 0.0,
                "tang_zhong": 0.0,
                "base_tang_zhong": "agua",
                "habilitar_ingredientes_extras": True,
                "malta": 0.0,
                "azucar": 0.0,
                "aove": 3.0,
                "mantequilla": 0.0,
                "leche_en_polvo": 0.0,
                "leche_liquida": 0.0,
                "huevo": 0.0,
                "calcular_hidratacion_real": False
            },
            "trenza_de_aragón": {
                "masa_final_objetivo": 500.0,
                "harina_1": 50.0,
                "harina_2": 50.0,
                "harina_3": 0.0,
                "harina_1_nombre": "VILLAMAYOR F.GALICIA W220",
                "harina_2_nombre": "REYES HR6 W370-W400",
                "harina_3_nombre": "HARINA 3",
                "agua_hidratacion": 50.0,
                "sal": 2.0,
                "levadura": 5.0,
                "tipo_levadura": "fresca",
                "prefermento": 0.0,
                "tipo_de_prefermento": "poolish",
                "inoculo_masa_madre": 33.3,
                "hidratacion_masa_madre": 100.0,
                "harina_para_prefermento": "harina 1",
                "levadura_prefermento": 0.6,
                "tang_zhong": 0.0,
                "base_tang_zhong": "agua",
                "habilitar_ingredientes_extras": True,
                "malta": 0.0,
                "azucar": 8.0,
                "aove": 0.0,
                "mantequilla": 5.0,
                "leche_en_polvo": 0.0,
                "leche_liquida": 0.0,
                "huevo": 0.0,
                "calcular_hidratacion_real": False,
                "notas": "## Notas\n\n* Porcentajes para aplicar a otras cantidades de harina.\n* Peso en gramos calculado para la fórmula de la receta.\n    > **294g de harina - 500g de masa - peso total 980g**\n\n## Resto de ingredientes de la fórmula.\n\n### Laminado:\n* Mantequilla: 34.01% (100g)\n\n### Crema:\n* Yema de huevo: 18.37% (54g - 3 yemas)\n* Azúcar: 20,41% (60g)\n* Agua: 10,20% (30g)\n\n### Frutos Secos:\n* Almendra laminada: 17.01% (50g)\n* Nueces (trituradas): 17.01% (50g)\n* Pasas: 17.01% (50g)\n> (dejar las pasas de remojo en ron un par de horas)\n\n### Glase:\n* Azúcar glas: 25,17% (74g)\n* Agua: 4,08% (12g)\n\n# Paso a paso\n\n## Elaboración de la masa laminada\n\nMezcla (los ingredientes de la fórmula) las harinas, el azúcar, la sal, la levadura desmenuzada y el agua. Amasa unos 5–8 minutos hasta desarrollar el gluten, integra los 14.7 g de mantequilla blanda y sigue amasando hasta obtener una bola lisa y elástica. Forma una bola, tápala y deja reposar 30 minutos en la nevera.\n\nColoca los 100 g de mantequilla fría entre dos papeles de horno y aplástala con el rodillo hasta formar un rectángulo uniforme de unos 15 × 20 cm. Guardar en nevera para que esté fría pero flexible.\n\nEstira la masa en un rectángulo del doble de largo que la placa de mantequilla. Coloca la mantequilla en el centro, dobla los dos extremos de la masa hacia el medio para cubrirla por completo y sella bien los bordes.\n\nPrimer pliegue sencillo. Estira el bloque suavemente a lo largo hasta obtener un rectángulo alargado (unos 50 cm) con un grosor parejo. Dobla el tercio superior hacia el centro y el tercio inferior encima (como un tríptico). Envuelve en film y refrigera 30 minutos.\n\nSegundo y tercer pliegue. Saca la masa, gírala 90° (dejando el lomo cerrado a un lado como un libro), estira de nuevo a lo largo y repite el pliegue en tres. Refrigera otros 30 minutos. Haz un tercer y último pliegue igual y deja reposar en frío al menos 30–45 minutos antes del estirado final.\n\n## Elaboración de la crema de yema\n\nCuece el azúcar con el agua a fuego suave hasta disolver (almíbar ligero), incorpóralo poco a poco sobre las yemas removiendo y vuelve al cazo a fuego bajo sin dejar de remover hasta que espese. Cúbrela a piel con film y deja enfríar por completo.\n\n## Formado, fermentación y horneado\n\nEstira la masa fría formando un rectángulo fino (35 × 45 cm), reparte la crema de yema en una capa uniforme dejando 1 cm libre  en un borde largo (para que después no se salga la crema y poder sellar), esparce por encima las nueces, la almendra y las pasas. Enrolla apretando con suavidad desde el lado largo con crema hacia el lado que quedo sin crema, para formar un rulo.\n\nPasa el rulo a un papel de horno, corta el rulo a lo largo por la mitad (corta dejando una punta, sin cortar, como unos 2cm ya unidos) y entrelaza ambas mitades con los cortes hacia arriba.\nCubre con un paño y déja levar a temperatura ambiente (22–25 °C) entre 1 hora y 1 hora y media, hasta que doble su volumen y se note esponjosa al tacto.\n\nPrecalienta a 180–200 °C (calor arriba y abajo) y hornea unos 30/35 minutos hasta que esté dorada; si se tuesta demasiado por arriba, tapa con una bandeja o papel aluminio.\n\nCuando este a punto de salir del horno, mezcla el azúcar glas con el agua hasta lograr una textura fluida y pincela la trenza todavía caliente. Déjala enfriar sobre rejilla antes de cortar."
            }
        }

        await store_formulas.async_save(data_formulas)

    if listado_harinas is None:
        _LOGGER.info("Inyectando catálogo profesional de harinas por defecto.")
        listado_harinas = [
            "HARINA MEDIA FUERZA",
            "HARINA FUERZA",
            "HARINA GRAN FUERZA",
            "HARINA INTEGRAL",
            "HARINA CENTENO",
            "HARINA ESPELTA",
            "REYES HR3 W200-W270",
            "REYES HR4 W270-W290",
            "REYES HR6 W370-W400",
            "REYES HRR +W400",
            "REYES HR GALEGA",
            "REYES HR GALEGA PEDRA",
            "REYES HR4 PIZZA",
            "VILLAMAYOR F.GALICIA W220",
            "VILLAMAYOR F.BELL W225",
            "VILLAMAYOR GF AA W440",
            "VILLAMAYOR GF EXTRA W480",
            "VILLAMAYOR TRIGO ECO MP",
            "VILLAMAYOR ECO INTEGRAL",
            "VILLAMAYOR ECO CENTENO",
            "VILLAMAYOR ECO ESPELTA",
            "O MUIÑO DE CUIÑA PAÍS",
            "HARIVASA 7 JULIO +W400"
        ]

        await store_harinas.async_save(listado_harinas)

    hass.data.setdefault(DOMAIN, {})
    hass.data[DOMAIN][entry.entry_id] = {
        "usar_sensor_fisico": entry.options.get(
            "usar_sensor_fisico", entry.data.get("usar_sensor_fisico", False)
        ),
        "entidad_termometro": entry.options.get(
            "entidad_termometro", entry.data.get("entidad_termometro", "manual")
        ),
    }
    
    from . import const
    store_sesion = Store(hass, STORAGE_VERSION, STORAGE_KEY_SESION)
    datos_sesion = await store_sesion.async_load() or {}

    const.RECETA_ACTIVA_MEMORIA = datos_sesion.get("receta_activa", "---")
    const.NOTAS_ACTIVA_MEMORIA = datos_sesion.get("notas_activa", "")
    establecer_tipo_levadura_actual(datos_sesion.get("tipo_levadura", "seca"))
    establecer_base_tz_actual(datos_sesion.get("base_tang_zhong", "agua"))

    hass.data[DOMAIN]["store_formulas"] = store_formulas
    hass.data[DOMAIN]["store_harinas"] = store_harinas
    hass.data[DOMAIN]["store_sesion"] = store_sesion
    hass.data[DOMAIN]["formulas"] = data_formulas
    hass.data[DOMAIN]["harinas"] = listado_harinas
    hass.data[DOMAIN]["entry_id"] = entry.entry_id

    hass.data[DOMAIN]["timer_estado"] = datos_sesion.get("timer_estado", {
        "minutos": 30,
        "etapa_actual": 1,
        "total_etapas": 4,
        "alerta_texto": "",
        "destino_notify": ""
    })
    
    hass.data[DOMAIN]["piezas_estado"] = datos_sesion.get("piezas_estado", {
        "modo_piezas": False,
        "num_piezas": 1,
        "peso_pieza": 1000
    })

    hass.data[DOMAIN]["panel_layout"] = datos_sesion.get("panel_layout", None)

    if not hass.data[DOMAIN].get("static_registered"):
        try:
            await hass.http.async_register_static_paths([
                StaticPathConfig(
                    url_path="/porcentaje_panadero_ui",
                    path=hass.config.path("custom_components/porcentaje_panadero/www"),
                    cache_headers=False
                )
            ])
        except RuntimeError:
            pass
        hass.data[DOMAIN]["static_registered"] = True
        hass.http.register_view(PorcentajePanaderoPdfView())

    if hass.is_running:
        await _async_registrar_recurso_lovelace(hass)
    else:
        async def _registrar_al_arrancar(_event: Event) -> None:
            await _async_registrar_recurso_lovelace(hass)

        hass.bus.async_listen_once(EVENT_HOMEASSISTANT_STARTED, _registrar_al_arrancar)


    await sincronizar_selectores_harina(hass, listado_harinas)

    hass.services.async_register(DOMAIN, "guardar_formula", guardar_formula_service)
    hass.services.async_register(DOMAIN, "confirmar_sobreescritura", confirmar_sobreescritura_service)
    hass.services.async_register(DOMAIN, "eliminar_formula", eliminar_formula_service)
    hass.services.async_register(DOMAIN, "confirmar_eliminacion", confirmar_eliminacion_service)
    hass.services.async_register(DOMAIN, "cargar_formula_en_sliders", cargar_formula_en_sliders_service)
    hass.services.async_register(DOMAIN, "alternar_tipo_levadura", alternar_tipo_levadura_service)
    hass.services.async_register(DOMAIN, "alternar_tang_zhong_base", alternar_tang_zhong_base_service)
    hass.services.async_register(DOMAIN, "balancear_harinas", balancear_harinas_service)
    hass.services.async_register(DOMAIN, "anadir_harina", gestion_anadir_harina_service)
    hass.services.async_register(DOMAIN, "eliminar_harina", gestion_eliminar_harina_service)
    hass.services.async_register(DOMAIN, "guardar_notas", guardar_notas_service)
    hass.services.async_register(DOMAIN, "preparar_pdf", preparar_pdf_service)
    hass.services.async_register(DOMAIN, "configurar_timer", configurar_timer_service)
    hass.services.async_register(DOMAIN, "iniciar_timer", iniciar_timer_service)
    hass.services.async_register(DOMAIN, "pausar_timer", pausar_timer_service)
    hass.services.async_register(DOMAIN, "reiniciar_timer", reiniciar_timer_service)
    hass.services.async_register(DOMAIN, "configurar_piezas", configurar_piezas_service)
    hass.services.async_register(DOMAIN, "guardar_panel_layout", guardar_panel_layout_service)
    hass.services.async_register(
        DOMAIN,
        "restaurar_formulas_fabrica",
        restaurar_formulas_fabrica_service,
        schema=vol.Schema({}),
    )
    hass.services.async_register(
        DOMAIN,
        "exportar_formula",
        exportar_formula_service,
        schema=vol.Schema({vol.Optional("nombre"): cv.string}),
        supports_response=SupportsResponse.ONLY,
    )
    hass.services.async_register(
        DOMAIN,
        "importar_formula",
        importar_formula_service,
        schema=vol.Schema({
            vol.Required("nombre"): cv.string,
            vol.Required("datos"): dict,
        }),
    )

    await hass.config_entries.async_forward_entry_setups(entry, PLATFORMS)
    from .timer import async_setup_timer_entity
    await async_setup_timer_entity(hass)
    await _async_asignar_categoria_entidades(hass, entry)

    from homeassistant.components import persistent_notification as pn

    @callback
    def _on_pn_update(update_type: str, notifications: dict) -> None:
        if update_type == "removed" and "porcentaje_panadero_timer" in notifications:
            from .timer import async_limpiar_notificacion_movil
            t_st = hass.data.get(DOMAIN, {}).get("timer_estado")
            if t_st and t_st.get("alerta_texto"):
                t_st["alerta_texto"] = ""
                hass.async_create_task(async_guardar_sesion_disco(hass))
                t_ent = hass.data.get(DOMAIN, {}).get("timer_entity")
                if t_ent:
                    t_ent.async_write_ha_state()
            hass.async_create_task(async_limpiar_notificacion_movil(hass))

    entry.async_on_unload(pn.async_register_callback(hass, _on_pn_update))

    mostrar_panel = entry.options.get(
        "mostrar_panel_lateral",
        entry.data.get("mostrar_panel_lateral", True)
    )
    if mostrar_panel:
        await _async_registrar_panel_lateral(hass)
    else:
        frontend.async_remove_panel(hass, "porcentaje-panadero")

    entry.async_on_unload(entry.add_update_listener(_async_update_options))

    return True

async def _async_update_options(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Recarga la integración al cambiar las opciones en la interfaz."""
    await hass.config_entries.async_reload(entry.entry_id)


async def async_unload_entry(hass: HomeAssistant, entry: ConfigEntry) -> bool:
    """Descarga de forma limpia las plataformas y los servicios de la integración al recargar."""
    _LOGGER.info("Descargando de forma segura los servicios y plataformas de Porcentaje Panadero.")

    unload_ok = await hass.config_entries.async_unload_platforms(entry, PLATFORMS)
    
    if unload_ok:
        frontend.async_remove_panel(hass, "porcentaje-panadero")
        for servicio in [
            "guardar_formula", "confirmar_sobreescritura", "eliminar_formula", 
            "confirmar_eliminacion", "cargar_formula_en_sliders", "alternar_tipo_levadura", 
            "alternar_tang_zhong_base", "balancear_harinas", "anadir_harina", "eliminar_harina",
            "guardar_notas", "restaurar_formulas_fabrica", "exportar_formula", "importar_formula",
            "configurar_timer", "iniciar_timer", "pausar_timer", "reiniciar_timer", "configurar_piezas",
            "preparar_pdf", "guardar_panel_layout"
        ]:
            hass.services.async_remove(DOMAIN, servicio)
            
        if DOMAIN in hass.data:
            hass.data[DOMAIN].pop("timer_entity", None)
            hass.data[DOMAIN].pop(entry.entry_id, None)

    return unload_ok


async def async_remove_entry(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Elimina el recurso JS de Lovelace cuando el usuario borra la integración."""
    url_base = "/porcentaje_panadero_ui/porcentaje-panadero-card.js"

    lovelace = hass.data.get("lovelace")
    if lovelace and getattr(lovelace, "resources", None):
        resources = lovelace.resources
        if isinstance(resources, ResourceStorageCollection):
            if not resources.loaded:
                await resources.async_load()

            for r in list(resources.async_items()):
                if r.get("url", "").startswith(url_base):
                    _LOGGER.info("Eliminando recurso Lovelace al desinstalar: %s", r.get("url"))
                    await resources.async_delete_item(r["id"])
   
   
async def _async_registrar_recurso_lovelace(hass: HomeAssistant) -> None:
    """Registra o actualiza automáticamente la tarjeta JS en los recursos de Lovelace."""
    manifest_path = Path(__file__).parent / "manifest.json"
    try:
        manifest_data = await hass.async_add_executor_job(
            lambda: json.loads(manifest_path.read_text(encoding="utf-8"))
        )
        version = manifest_data.get("version", "6.0.3")
    except Exception:
        version = "6.0.3"

    url_base = "/porcentaje_panadero_ui/porcentaje-panadero-card.js"
    url_versionada = f"{url_base}?v={version}"

    lovelace = hass.data.get("lovelace")
    if lovelace and getattr(lovelace, "resources", None):
        resources = lovelace.resources
        if isinstance(resources, ResourceStorageCollection):
            if not resources.loaded:
                await resources.async_load()

            existente = next(
                (r for r in resources.async_items() if r.get("url", "").startswith(url_base)),
                None,
            )

            if existente is None:
                _LOGGER.info("Registrando recurso Lovelace automáticamente: %s", url_versionada)
                await resources.async_create_item({"res_type": "module", "url": url_versionada})
            elif existente.get("url") != url_versionada:
                _LOGGER.info("Actualizando versión de recurso Lovelace a: %s", url_versionada)
                await resources.async_update_item(
                    existente["id"], {"res_type": "module", "url": url_versionada}
                )
            return

    add_extra_js_url(hass, url_versionada)

# ==========================================
#     MÓDULOS DE LECTURA E INYECCIÓN DE UI
# ==========================================

def buscar_estado_entidad(hass, nombre_base, default_val=0.0):
    """Busca la entidad en el Core probando todas las variantes unificadas posibles."""
    from . import const
  
    if nombre_base in ["nombre_nueva_formula", "pan_nombre_nueva_formula"]:
        st_texto = hass.states.get("text.nombre_nueva_formula")
        if st_texto and st_texto.state not in ["unavailable", "unknown", ""]:
            return st_texto.state

    limpio = nombre_base.replace("pan_pct_", "").replace("pan_t_", "").replace("pan_", "")

    equivalencias = {
        "masa_final": "number.masa_final_objetivo",
        "harina_1": "number.harina_1",
        "harina_2": "number.harina_2",
        "harina_3": "number.harina_3",
        "agua": "number.agua_hidratacion",
        "sal": "number.sal",
        "levadura": "number.levadura",
        "prefermento": "number.prefermento",
        "hidratacion_masa_madre": "number.hidratacion_masa_madre",
        "levadura_prefermento": "number.levadura_prefermento",
        "tang_zhong": "number.tang_zhong",
        "malta": "number.malta",
        "azucar": "number.azucar",
        "aove": "number.aove",
        "mantequilla": "number.mantequilla",
        "leche_en_polvo": "number.leche_en_polvo",
        "leche_liquida": "number.leche_liquida",
        "leche": "number.leche_liquida",
        "huevo": "number.huevo",
        "t_objetivo_masa": "number.temperatura_objetivo_masa",
        "t_harina": "number.temperatura_harina",
        "t_prefermento": "number.temperatura_prefermento",
        "t_friccion_amasadora": "number.temperatura_friccion_amasadora",
        "t_ambiente": "number.temperatura_ambiente",
        "tipo_prefermento": "select.porcentaje_panadero_tipo_de_prefermento" if hass.states.get("select.porcentaje_panadero_tipo_de_prefermento") else "select.tipo_de_prefermento",
        "harina_para_prefermento": "select.porcentaje_panadero_harina_para_prefermento" if hass.states.get("select.porcentaje_panadero_harina_para_prefermento") else "select.harina_para_prefermento",
        "extras": "switch.habilitar_ingredientes_extras"
    }

    if limpio in equivalencias:
        state = hass.states.get(equivalencias[limpio])
        if state and state.state not in ["unavailable", "unknown", ""]:
            return float(state.state) if "number" in equivalencias[limpio] else state.state

    variantes = [
        f"number.pan_pct_{limpio}", f"number.pan_t_{limpio}", f"number.pan_{limpio}",
        f"number.{limpio}",
        f"select.{limpio}", f"switch.{limpio}", f"text.{limpio}"
    ]

    for entidad_id in variantes:
        state = hass.states.get(entidad_id)
        if state and state.state not in ["unavailable", "unknown", ""]:
            try:
                return float(state.state)
            except (ValueError, TypeError):
                pass

    for entidad_id in variantes:
        state = hass.states.get(entidad_id)
        if state and state.state not in ["unavailable", "unknown", ""]:
            return state.state

    return default_val


async def forzar_inyeccion_slider(hass, nombre_base, valor):
    """Busca el ID real nativo activo del slider e inyecta el valor de forma asíncrona."""
    
    if nombre_base in ["nombre_nueva_formula", "pan_nombre_nueva_formula"]:
        if hass.states.get("text.nombre_nueva_formula") is not None:
            await hass.services.async_call("text", "set_value", {
                "entity_id": "text.nombre_nueva_formula",
                "value": str(valor)
            })
            return True

    limpio = nombre_base.replace("pan_pct_", "").replace("pan_t_", "").replace("pan_", "")

    equivalencias_id = {
        "masa_final_objetivo": "number.masa_final_objetivo",
        "masa_final": "number.masa_final_objetivo",
        "harina_1": "number.harina_1",
        "harina_2": "number.harina_2",
        "harina_3": "number.harina_3",
        "agua_hidratacion": "number.agua_hidratacion",
        "agua": "number.agua_hidratacion",
        "sal": "number.sal",
        "levadura": "number.levadura",
        "prefermento": "number.prefermento",
        "hidratacion_masa_madre": "number.hidratacion_masa_madre",
        "inoculo_masa_madre": "number.inoculo_masa_madre",
        "levadura_prefermento": "number.levadura_prefermento",
        "tang_zhong": "number.tang_zhong",
        "malta": "number.malta",
        "azucar": "number.azucar",
        "aove": "number.aove",
        "mantequilla": "number.mantequilla",
        "leche_en_polvo": "number.leche_en_polvo",
        "leche_liquida": "number.leche_liquida",
        "leche": "number.leche_liquida",
        "huevo": "number.huevo",
        "t_objetivo_masa": "number.temperatura_objetivo_masa",
        "t_harina": "number.temperatura_harina",
        "t_prefermento": "number.temperatura_prefermento",
        "t_friccion_amasadora": "number.temperatura_friccion_amasadora",
        "t_ambiente": "number.temperatura_ambiente",
        "tipo_prefermento": "select.tipo_de_prefermento",
        "tipo_de_prefermento": "select.tipo_de_prefermento",
        "harina_para_prefermento": "select.harina_para_prefermento",
        "habilitar_ingredientes_extras": "switch.habilitar_ingredientes_extras",
        "extras": "switch.habilitar_ingredientes_extras",
        "calcular_hidratacion_real": "switch.calcular_hidratacion_real"
    }

    if limpio in equivalencias_id and hass.states.get(equivalencias_id[limpio]) is not None:
        entidad_id = equivalencias_id[limpio]
        partes = entidad_id.split(".")
        dominio = partes[0]

        if dominio == "select":
            servicio = "select_option"
            params = {"entity_id": entidad_id, "option": str(valor)}
        elif dominio == "switch":
            servicio = "turn_on" if valor else "turn_off"
            params = {"entity_id": entidad_id}
        else:
            servicio = "set_value"
            params = {"entity_id": entidad_id, "value": float(valor)}

        await hass.services.async_call(dominio, servicio, params)
        return True

    variantes = [f"number.{limpio}", f"select.{limpio}", f"switch.{limpio}"]
    for entidad_id in variantes:
        if hass.states.get(entidad_id) is not None:
            partes = entidad_id.split(".")
            dominio = partes[0]

            if dominio == "select":
                servicio = "select_option"
                params = {"entity_id": entidad_id, "option": str(valor)}
            elif dominio == "switch":
                servicio = "turn_on" if valor else "turn_off"
                params = {"entity_id": entidad_id}
            else:
                servicio = "set_value"
                params = {"entity_id": entidad_id, "value": float(valor)}

            await hass.services.async_call(dominio, servicio, params)
            return True

    return False


def obtener_datos_interfaz(hass):
    """Captura los estados actuales leyendo los dominios nativos de forma blindada."""
    from . import const
    
    st_masa = hass.states.get("number.masa_final_objetivo")
    try:
        masa_real = float(st_masa.state) if st_masa and st_masa.state not in ["unavailable", "unknown", ""] else 1000.0
    except (ValueError, TypeError):
        masa_real = 1000.0

    st_inoculo = hass.states.get("number.inoculo_masa_madre")
    try:
        inoculo_real = float(st_inoculo.state) if st_inoculo and st_inoculo.state not in ["unavailable", "unknown", ""] else 33.3
    except (ValueError, TypeError):
        inoculo_real = 33.3

    sel_h1 = hass.states.get("select.harina_principal_1")
    sel_h2 = hass.states.get("select.harina_secundaria_2")
    sel_h3 = hass.states.get("select.harina_secundaria_3")

    return {
        "masa_final_objetivo": masa_real,
        "harina_1": float(buscar_estado_entidad(hass, "harina_1", 100.0)),
        "harina_2": float(buscar_estado_entidad(hass, "harina_2", 0.0)),
        "harina_3": float(buscar_estado_entidad(hass, "harina_3", 0.0)),
        "harina_1_nombre": sel_h1.state if sel_h1 and sel_h1.state not in ["unknown", "unavailable", ""] else "Harina de Trigo",
        "harina_2_nombre": sel_h2.state if sel_h2 and sel_h2.state not in ["unknown", "unavailable", ""] else "Harina de Centeno",
        "harina_3_nombre": sel_h3.state if sel_h3 and sel_h3.state not in ["unknown", "unavailable", ""] else "Harina de Espelta",
        "agua_hidratacion": float(buscar_estado_entidad(hass, "agua", 60.0)),
        "sal": float(buscar_estado_entidad(hass, "sal", 2.0)),
        "levadura": float(buscar_estado_entidad(hass, "levadura", 0.7)),
        "tipo_levadura": obtener_tipo_levadura_actual(),
        "prefermento": float(buscar_estado_entidad(hass, "prefermento", 0.0)),
        "tipo_de_prefermento": str(buscar_estado_entidad(hass, "tipo_prefermento", "poolish")),
        "inoculo_masa_madre": inoculo_real,
        "hidratacion_masa_madre": float(buscar_estado_entidad(hass, "hidratacion_masa_madre", 100.0)),
        "harina_para_prefermento": str(buscar_estado_entidad(hass, "harina_para_prefermento", "harina 1")),
        "levadura_prefermento": float(buscar_estado_entidad(hass, "levadura_prefermento", 0.0)),
        "tang_zhong": float(buscar_estado_entidad(hass, "tang_zhong", 0.0)),
        "base_tang_zhong": obtener_base_tz_actual(),
        "habilitar_ingredientes_extras": hass.states.is_state("switch.habilitar_ingredientes_extras", "on"),
        "malta": float(buscar_estado_entidad(hass, "malta", 0.0)),
        "azucar": float(buscar_estado_entidad(hass, "azucar", 0.0)),
        "aove": float(buscar_estado_entidad(hass, "aove", 0.0)),
        "mantequilla": float(buscar_estado_entidad(hass, "mantequilla", 0.0)),
        "leche_en_polvo": float(buscar_estado_entidad(hass, "leche_en_polvo", 0.0)),
        "leche_liquida": float(buscar_estado_entidad(hass, "leche", 0.0)),
        "huevo": float(buscar_estado_entidad(hass, "huevo", 0.0)),
        "calcular_hidratacion_real": hass.states.is_state("switch.calcular_hidratacion_real", "on"),
        "notas": const.NOTAS_ACTIVA_MEMORIA,
        "modo_piezas": bool(hass.data.get(DOMAIN, {}).get("piezas_estado", {}).get("modo_piezas", False)),
        "num_piezas": int(hass.data.get(DOMAIN, {}).get("piezas_estado", {}).get("num_piezas", 1)),
        "peso_pieza": int(hass.data.get(DOMAIN, {}).get("piezas_estado", {}).get("peso_pieza", 1000)),
    }


async def async_guardar_sesion_disco(hass: HomeAssistant) -> None:
    """Guarda en disco la receta activa, notas y estados de sesión para sobrevivir a reinicios."""
    from . import const
    if DOMAIN not in hass.data or "store_sesion" not in hass.data[DOMAIN]:
        return
    store_sesion = hass.data[DOMAIN]["store_sesion"]
    payload = {
        "receta_activa": const.RECETA_ACTIVA_MEMORIA,
        "notas_activa": const.NOTAS_ACTIVA_MEMORIA,
        "tipo_levadura": obtener_tipo_levadura_actual(),
        "base_tang_zhong": obtener_base_tz_actual(),
        "timer_estado": hass.data[DOMAIN].get("timer_estado", {}),
        "piezas_estado": hass.data[DOMAIN].get("piezas_estado", {}),
        "panel_layout": hass.data[DOMAIN].get("panel_layout"),
    }
    
    await store_sesion.async_save(payload)

# ==========================================
#         SERVICIOS DE GESTIÓN DE FÓRMULAS
# ==========================================

async def guardar_formula_service(call: ServiceCall):
    """Guarda una receta nueva o actualiza la activa de forma asíncrona y segura usando Store."""
    from . import const
    hass = call.hass

    estado_texto = hass.states.get("text.nombre_nueva_formula")
    nombre_raw = estado_texto.state if estado_texto else ""

    if not nombre_raw or str(nombre_raw).strip() in ["", "0.0", "0", "unknown", "unavailable"]:
        nombre_raw = const.RECETA_ACTIVA_MEMORIA

    if not nombre_raw or str(nombre_raw).strip() in ["", "---", "unknown", "unavailable"]:
        _LOGGER.warning("Intento de guardado fallido: No hay nombre en el cuadro de texto ni receta activa.")
        return

    nombre_limpio_receta = nombre_raw.strip()
    nombre_id = str(nombre_limpio_receta).replace(" ", "_").lower()
    
    store = hass.data[DOMAIN]["store_formulas"]
    data = hass.data[DOMAIN]["formulas"]

    data[nombre_id] = obtener_datos_interfaz(hass)
    data = dict(sorted(data.items(), key=lambda x: x[0].lower()))
    hass.data[DOMAIN]["formulas"] = data
    await store.async_save(data)

    _LOGGER.info("Fórmula '%s' persistida con éxito en el Store seguro.", nombre_id)

    const.RECETA_ACTIVA_MEMORIA = nombre_limpio_receta

    if hass.states.get("text.nombre_nueva_formula") is not None:
        await hass.services.async_call("text", "set_value", {
            "entity_id": "text.nombre_nueva_formula", 
            "value": ""
        })

    componente_select = hass.data.get("select")
    if componente_select and hasattr(componente_select, "entities"):
        for entidad in componente_select.entities:
            if entidad.entity_id == "select.formula_de_receta":
                await entidad.async_recargar_recetas()

    hass.bus.fire("porcentaje_panadero_recetas_actualizadas", {})

    await asyncio.sleep(0.1)

    if hass.states.get("select.formula_de_receta") is not None:
        await hass.services.async_call("select", "select_option", {
            "entity_id": "select.formula_de_receta",
            "option": const.RECETA_ACTIVA_MEMORIA
        })
        
    await async_guardar_sesion_disco(hass)


async def confirmar_sobreescritura_service(call: ServiceCall):
    """Servicio definitivo que se ejecuta tras la confirmación de sobreescritura."""
    from . import const
    hass = call.hass

    nombre_raw = const.RECETA_ACTIVA_MEMORIA
    if not nombre_raw or str(nombre_raw).strip() in ["", "---", "unknown", "unavailable"]:
        _LOGGER.warning("Intento de actualización fallido: No hay ninguna receta activa en el obrador.")
        return

    nombre_limpio_receta = str(nombre_raw).strip()
    nombre_id = nombre_limpio_receta.replace(" ", "_").lower()
    
    store = hass.data[DOMAIN]["store_formulas"]
    data = hass.data[DOMAIN]["formulas"]
    
    data[nombre_id] = obtener_datos_interfaz(hass)
    data = dict(sorted(data.items(), key=lambda x: x[0].lower()))
    hass.data[DOMAIN]["formulas"] = data
    await store.async_save(data)

    _LOGGER.info("Fórmula '%s' actualizada en el Store seguro.", nombre_id)

    if hass.states.get("text.nombre_nueva_formula") is not None:
        await hass.services.async_call("text", "set_value", {"entity_id": "text.nombre_nueva_formula", "value": ""})

    const.RECETA_ACTIVA_MEMORIA = nombre_limpio_receta

    componente_select = hass.data.get("select")
    if componente_select and hasattr(componente_select, "entities"):
        for entidad in componente_select.entities:
            if entidad.entity_id == "select.formula_de_receta":
                await entidad.async_recargar_recetas()

    hass.bus.fire("porcentaje_panadero_recetas_actualizadas", {})

    await asyncio.sleep(0.1)

    if hass.states.get("select.formula_de_receta") is not None:
        await hass.services.async_call("select", "select_option", {
            "entity_id": "select.formula_de_receta",
            "option": const.RECETA_ACTIVA_MEMORIA
        })

    await async_guardar_sesion_disco(hass)


async def eliminar_formula_service(call: ServiceCall):
    """Usa la memoria de Python para saber que receta borrar disparando la confirmacion."""
    from . import const
    nombre_raw = const.RECETA_ACTIVA_MEMORIA
    if nombre_raw in ["", "---", "unknown", "unavailable"]:
        _LOGGER.warning("Intento de borrado fallido: No hay ninguna receta activa en el obrador.")
        return

    nombre_id = nombre_raw.strip().replace(" ", "_").lower()
    _LOGGER.info("Solicitando confirmacion de borrado para la receta activa: %s", nombre_id)
    call.hass.bus.fire("porcentaje_panadero_alerta_eliminar", {"nombre": str(nombre_raw)})


async def confirmar_eliminacion_service(call: ServiceCall):
    """Servicio definitivo que destruye del Store la fórmula tras validarse el borrado."""
    from . import const
    hass = call.hass

    nombre_raw = const.RECETA_ACTIVA_MEMORIA
    if nombre_raw in ["", "---", "unknown", "unavailable"]:
        return

    nombre_id = nombre_raw.strip().replace(" ", "_").lower()
    data = hass.data[DOMAIN]["formulas"]
    store = hass.data[DOMAIN]["store_formulas"]

    if nombre_id in data:
        del data[nombre_id]
        await store.async_save(data)
        _LOGGER.info("Fórmula '%s' destruida del Store seguro tras confirmación.", nombre_id)

    const.RECETA_ACTIVA_MEMORIA = "---"
    
    await hass.services.async_call("button", "press", {"entity_id": "button.restablecer_parametros_base"})
    
    if hass.states.get("select.formula_de_receta") is not None:
        await hass.services.async_call("select", "select_option", {"entity_id": "select.formula_de_receta", "option": "---"})
    
    await async_guardar_sesion_disco(hass)


async def guardar_notas_service(call: ServiceCall):
    """Guarda las notas de elaboración en memoria y en el Store si hay receta activa."""
    from . import const
    hass = call.hass

    notas_texto = str(call.data.get("notas", ""))
    const.NOTAS_ACTIVA_MEMORIA = notas_texto

    nombre_raw = const.RECETA_ACTIVA_MEMORIA
    if nombre_raw and str(nombre_raw).strip() not in ["", "---", "unknown", "unavailable"]:
        nombre_id = str(nombre_raw).strip().replace(" ", "_").lower()
        store = hass.data[DOMAIN]["store_formulas"]
        data = hass.data[DOMAIN]["formulas"]
        if nombre_id in data:
            data[nombre_id]["notas"] = notas_texto
            await store.async_save(data)
            _LOGGER.info("Notas guardadas en Store para la receta '%s'.", nombre_id)

    hass.bus.fire("porcentaje_panadero_notas_actualizadas", {})
    
    await async_guardar_sesion_disco(hass)


async def preparar_pdf_service(call: ServiceCall):
    import base64
    hass = call.hass
    filename = Path(str(call.data.get("filename", "receta_panadera.pdf"))).name
    b64_data = str(call.data.get("data_b64", ""))
    if not filename.endswith(".pdf"):
        filename += ".pdf"
    pdf_cache = hass.data[DOMAIN].setdefault("pdf_cache", {})
    if len(pdf_cache) > 10:
        pdf_cache.clear()
    pdf_cache[filename] = base64.b64decode(b64_data)

# ================
#   TEMPORIZADOR
# ================

def _actualizar_estado_timer_nativo(hass: HomeAssistant) -> None:
    t_ent = hass.data.get(DOMAIN, {}).get("timer_entity")
    if t_ent:
        t_ent.async_write_ha_state()


async def configurar_timer_service(call: ServiceCall):
    hass = call.hass
    t_state = hass.data[DOMAIN]["timer_estado"]
    t_ent = hass.data[DOMAIN].get("timer_entity")

    if call.data.get("limpiar_alerta"):
        from .timer import async_limpiar_notificacion_movil
        t_state["alerta_texto"] = ""
        await hass.services.async_call("persistent_notification", "dismiss", {
            "notification_id": "porcentaje_panadero_timer"
        })
        await async_limpiar_notificacion_movil(hass)
        await async_guardar_sesion_disco(hass)
        _actualizar_estado_timer_nativo(hass)
        return

    if "destino_notify" in call.data:
        t_state["destino_notify"] = str(call.data["destino_notify"]).strip()
        await async_guardar_sesion_disco(hass)
        _actualizar_estado_timer_nativo(hass)
        if "minutos" not in call.data and "total_etapas" not in call.data:
            return

    if t_ent and t_ent.state == "active":
        return

    if "minutos" in call.data:
        mins = max(1, min(240, int(call.data["minutos"])))
        t_state["minutos"] = mins
        t_state["etapa_actual"] = 1
        if t_ent:
            t_ent.async_cancel()
            t_ent._config["duration"] = timedelta(minutes=mins)
            t_ent._duration = timedelta(minutes=mins)

    if "total_etapas" in call.data:
        t_state["total_etapas"] = max(1, min(12, int(call.data["total_etapas"])))
        t_state["etapa_actual"] = 1

    t_state["alerta_texto"] = ""
    await async_guardar_sesion_disco(hass)
    _actualizar_estado_timer_nativo(hass)


async def iniciar_timer_service(call: ServiceCall):
    from .timer import async_limpiar_notificacion_movil
    hass = call.hass
    t_state = hass.data[DOMAIN]["timer_estado"]
    t_ent = hass.data[DOMAIN].get("timer_entity")
    if not t_ent or t_ent.state == "active":
        return

    t_state["alerta_texto"] = ""
    await hass.services.async_call("persistent_notification", "dismiss", {
        "notification_id": "porcentaje_panadero_timer"
    })
    await async_limpiar_notificacion_movil(hass)

    if t_ent.state == "paused":
        t_ent.async_start()
    else:
        mins = int(t_state.get("minutos", 30))
        t_ent.async_start(timedelta(minutes=mins))

    await async_guardar_sesion_disco(hass)
    _actualizar_estado_timer_nativo(hass)


async def pausar_timer_service(call: ServiceCall):
    hass = call.hass
    t_ent = hass.data[DOMAIN].get("timer_entity")
    if not t_ent or t_ent.state != "active":
        return
    t_ent.async_pause()
    await async_guardar_sesion_disco(hass)
    _actualizar_estado_timer_nativo(hass)


async def reiniciar_timer_service(call: ServiceCall):
    from .timer import async_limpiar_notificacion_movil
    hass = call.hass
    t_state = hass.data[DOMAIN]["timer_estado"]
    t_ent = hass.data[DOMAIN].get("timer_entity")
    mins = int(t_state.get("minutos", 30))
    t_state["etapa_actual"] = 1
    t_state["alerta_texto"] = ""
    await hass.services.async_call("persistent_notification", "dismiss", {
        "notification_id": "porcentaje_panadero_timer"
    })
    await async_limpiar_notificacion_movil(hass)
    if t_ent:
        t_ent.async_cancel()
        t_ent._config["duration"] = timedelta(minutes=mins)
        t_ent._duration = timedelta(minutes=mins)
    await async_guardar_sesion_disco(hass)
    _actualizar_estado_timer_nativo(hass)


async def configurar_piezas_service(call: ServiceCall):
    hass = call.hass
    p_state = hass.data[DOMAIN].setdefault("piezas_estado", {"modo_piezas": False, "num_piezas": 1, "peso_pieza": 1000})
    if "modo_piezas" in call.data:
        p_state["modo_piezas"] = bool(call.data["modo_piezas"])
    if "num_piezas" in call.data:
        p_state["num_piezas"] = max(1, int(call.data["num_piezas"]))
    if "peso_pieza" in call.data:
        p_state["peso_pieza"] = max(1, int(round(float(call.data["peso_pieza"]))))
    await async_guardar_sesion_disco(hass)
    hass.bus.fire("porcentaje_panadero_notas_actualizadas", {})


async def guardar_panel_layout_service(call: ServiceCall):
    hass = call.hass
    layout = call.data.get("layout")
    num_cols = call.data.get("num_cols")
    if isinstance(layout, list):
        hass.data[DOMAIN]["panel_layout"] = {
            "layout": layout,
            "num_cols": int(num_cols) if num_cols is not None else 2,
        }
        await async_guardar_sesion_disco(hass)
        hass.bus.fire("porcentaje_panadero_notas_actualizadas", {})


async def cargar_formula_en_sliders_service(call: ServiceCall):
    """Mueve los controles de la pantalla al seleccionar una receta adaptando IDs (Sin bloqueos de disco)."""
    from . import const
    hass = call.hass
    
    nombre_id = call.data.get("nombre").strip().replace(" ", "_").lower()
    
    data = hass.data[DOMAIN]["formulas"]

    if nombre_id in data:
        const.CARGANDO_RECETA_BLOQUEO = True
        receta = data[nombre_id]
        
        try:
            async def inyectar_harina_segura(id_selector, clave_json, fallback_default):
                marca_guardada = receta.get(clave_json, fallback_default)
                state_obj = hass.states.get(id_selector)
                if state_obj and "options" in state_obj.attributes:
                    opciones_sistema = state_obj.attributes["options"]
                    if marca_guardada in opciones_sistema:
                        await hass.services.async_call("select", "select_option", {
                            "entity_id": id_selector, "option": marca_guardada
                        })
                    else:
                        _LOGGER.info(
                            "La harina '%s' ya no existe en el catálogo. Restableciendo selector a '%s'.",
                            marca_guardada,
                            fallback_default,
                        )
                        await hass.services.async_call(
                            "select",
                            "select_option",
                            {
                                "entity_id": id_selector,
                                "option": fallback_default,
                            },
                            blocking=True,
                        )

            await inyectar_harina_segura("select.harina_principal_1", "harina_1_nombre", "HARINA 1")
            await inyectar_harina_segura("select.harina_secundaria_2", "harina_2_nombre", "HARINA 2")
            await inyectar_harina_segura("select.harina_secundaria_3", "harina_3_nombre", "HARINA 3")

            for key, val in receta.items():
                if key in ["tipo_levadura", "base_tang_zhong", "harina_1_nombre", "harina_2_nombre", "harina_3_nombre", "notas", "modo_piezas", "num_piezas", "peso_pieza"]:
                    continue
                
                if isinstance(val, str):
                    val = val.lower().strip()
                    
                await forzar_inyeccion_slider(hass, key, val)
                
        finally:
            tipo_leva_receta = receta.get("tipo_levadura", "seca")
            establecer_tipo_levadura_actual(tipo_leva_receta)
            
            tipo_base_tz = receta.get("base_tang_zhong", "agua")
            establecer_base_tz_actual(tipo_base_tz)
            
            componente_button = hass.data.get("button")
            if componente_button and hasattr(componente_button, "entities"):
                for entidad in componente_button.entities:
                    if entidad.entity_id in [ID_BOTON_LEVADURA, ID_BOTON_TANG_ZHONG]:
                        entidad.async_write_ha_state()

            const.RECETA_ACTIVA_MEMORIA = nombre_id.replace("_", " ").title()
            const.NOTAS_ACTIVA_MEMORIA = receta.get("notas", "")
            hass.bus.fire("porcentaje_panadero_notas_actualizadas", {})

            hass.data[DOMAIN]["piezas_estado"] = {
                "modo_piezas": bool(receta.get("modo_piezas", False)),
                "num_piezas": int(receta.get("num_piezas", 1)),
                "peso_pieza": int(receta.get("peso_pieza", 1000)),
            }

            const.CARGANDO_RECETA_BLOQUEO = False

            await asyncio.sleep(0.3)
            await hass.services.async_call(DOMAIN, "balancear_harinas", {"harina_origen": 1})
            await async_guardar_sesion_disco(hass)
 
 
async def alternar_tipo_levadura_service(call: ServiceCall):
    """Conmuta entre levadura aplicando el factor x3 o /3 leyendo los números reales actuales."""
    tipo_actual = obtener_tipo_levadura_actual()
    nuevo_tipo = "fresca" if tipo_actual == "seca" else "seca"

    st_leva = call.hass.states.get("number.levadura")
    st_leva_pref = call.hass.states.get("number.levadura_prefermento")
    
    pct_leva_principal = float(st_leva.state) if st_leva and st_leva.state not in ["unavailable", "unknown", ""] else 0.7
    pct_leva_pref_val = float(st_leva_pref.state) if st_leva_pref and st_leva_pref.state not in ["unavailable", "unknown", ""] else 0.0

    nuevo_pct = round(pct_leva_principal * 3.0, 2) if tipo_actual == "seca" else round(pct_leva_principal / 3.0, 2)
    nuevo_pct_pref = round(pct_leva_pref_val * 3.0, 2) if tipo_actual == "seca" else round(pct_leva_pref_val / 3.0, 2)

    establecer_tipo_levadura_actual(nuevo_tipo)

    if call.hass.states.get("number.levadura") is not None:
        await call.hass.services.async_call("number", "set_value", {"entity_id": "number.levadura", "value": nuevo_pct})
    if pct_leva_pref_val > 0 and call.hass.states.get("number.levadura_prefermento") is not None:
        await call.hass.services.async_call("number", "set_value", {"entity_id": "number.levadura_prefermento", "value": nuevo_pct_pref})

    componente_button = call.hass.data.get("button")
    if componente_button and hasattr(componente_button, "entities"):
        for entidad in componente_button.entities:
            if entidad.entity_id == ID_BOTON_LEVADURA:
                entidad.async_write_ha_state()
    await async_guardar_sesion_disco(call.hass)


async def alternar_tang_zhong_base_service(call: ServiceCall):
    """Conmuta la base líquida del Tang-Zhong y fuerza el balanceo matemático de líquidos."""
    base_actual = obtener_base_tz_actual()
    nueva_base = "leche" if base_actual == "agua" else "agua"
    
    establecer_base_tz_actual(nueva_base)

    componente_button = call.hass.data.get("button")
    if componente_button and hasattr(componente_button, "entities"):
        for entidad in componente_button.entities:
            if entidad.entity_id == ID_BOTON_TANG_ZHONG:
                entidad.async_write_ha_state()

    await call.hass.services.async_call(DOMAIN, "balancear_harinas", {"harina_origen": 1})
    await async_guardar_sesion_disco(call.hass)


async def balancear_harinas_service(call: ServiceCall):
    """Mantiene el balance reactivo al 100% y resetea extras de forma limpia."""
    from . import const
    hass = call.hass
    harina_cambiada = call.data.get("harina_origen", 1)

    h1 = float(buscar_estado_entidad(hass, "harina_1", 100.0))
    h2 = float(buscar_estado_entidad(hass, "harina_2", 0.0))
    h3 = float(buscar_estado_entidad(hass, "harina_3", 0.0))

    if (h1 + h2 + h3) != 100:
        if harina_cambiada == 1:
            nuevo_h2 = max(0.0, 100.0 - h1 - h3)
            nuevo_h3 = max(0.0, 100.0 - h1 - nuevo_h2)
            await forzar_inyeccion_slider(hass, "harina_2", nuevo_h2)
            await forzar_inyeccion_slider(hass, "harina_3", nuevo_h3)
        elif harina_cambiada == 2:
            nuevo_h1 = max(0.0, 100.0 - h2 - h3)
            await forzar_inyeccion_slider(hass, "harina_1", nuevo_h1)
            if (nuevo_h1 + h2 + h3) != 100:
                nuevo_h3 = max(0.0, 100.0 - h2 - nuevo_h1)
                await forzar_inyeccion_slider(hass, "harina_3", nuevo_h3)
        elif harina_cambiada == 3:
            nuevo_h1 = max(0.0, 100.0 - h2 - h3)
            await forzar_inyeccion_slider(hass, "harina_1", nuevo_h1)
            if (nuevo_h1 + h2 + h3) != 100:
                nuevo_h2 = max(0.0, 100.0 - h3 - nuevo_h1)
                await forzar_inyeccion_slider(hass, "harina_2", nuevo_h2)

    extras_on = hass.states.is_state("switch.habilitar_ingredientes_extras", "on")
    if not extras_on:
        for extra_key in ["malta", "azucar", "aove", "mantequilla", "leche_en_polvo", "leche_liquida", "huevo", "tang_zhong"]:
            if buscar_estado_entidad(hass, extra_key, 0.0) > 0.0:
                await forzar_inyeccion_slider(hass, extra_key, 0.0)

# ==========================================
#     GESTIÓN ASÍNCRONA DE HARINAS (STORE)
# ==========================================

async def gestion_anadir_harina_service(call: ServiceCall):
    """Toma el texto del cuadro nativo de harinas y lo registra en el Store de harinas."""
    hass = call.hass
    estado_texto = hass.states.get("text.nombre_nueva_harina")
    nueva_harina = estado_texto.state.strip() if estado_texto else ""

    if not nueva_harina or nueva_harina.upper() in ["", "UNKNOWN", "UNAVAILABLE", "---"]:
        return

    _LOGGER.info("Registrando nueva materia prima en el almacén: %s", nueva_harina)
    harinas = hass.data[DOMAIN]["harinas"]
    store_harinas = hass.data[DOMAIN]["store_harinas"]

    if nueva_harina not in harinas:
        harinas.append(nueva_harina)
        await store_harinas.async_save(harinas)

    if hass.states.get("text.nombre_nueva_harina") is not None:
        await hass.services.async_call("text", "set_value", {"entity_id": "text.nombre_nueva_harina", "value": ""})

    await sincronizar_selectores_harina(hass, harinas)


async def gestion_eliminar_harina_service(call: ServiceCall):
    """Purga del Store de harinas la materia prima seleccionada."""
    hass = call.hass
    estado_select = hass.states.get("select.porcentaje_panadero_pan_select_retirar_harina_del_inventario")
    harina_a_borrar = estado_select.state if estado_select else ""

    if not harina_a_borrar or harina_a_borrar.upper() in ["", "UNKNOWN", "UNAVAILABLE", "---"]:
        return

    _LOGGER.info("Purgando del almacén la materia prima: %s", harina_a_borrar)
    harinas = hass.data[DOMAIN]["harinas"]
    store_harinas = hass.data[DOMAIN]["store_harinas"]

    if harina_a_borrar in harinas:
        harinas.remove(harina_a_borrar)
        await store_harinas.async_save(harinas)

    await sincronizar_selectores_harina(hass, harinas)

    id_purga = "select.porcentaje_panadero_pan_select_retirar_harina_del_inventario"
    if hass.states.get(id_purga) is not None:
        await hass.services.async_call("select", "select_option", {"entity_id": id_purga, "option": "---"})


async def sincronizar_selectores_harina(hass: HomeAssistant, lista_harinas):
    """Sincroniza y fuerza la actualización de opciones en Lovelace de forma instantánea."""
    marcas_reales = [h for h in lista_harinas if h not in ["HARINA 1", "HARINA 2", "HARINA 3", "---"]]
    lista_bascula = list(marcas_reales)
    
    for texto_base in ["HARINA 1", "HARINA 2", "HARINA 3"]:
        if texto_base not in lista_bascula:
            lista_bascula.append(texto_base)

    lista_purga = ["---"] + marcas_reales

    try:
        if DOMAIN in hass.data and "harinas" in hass.data[DOMAIN]:
            hass.data[DOMAIN]["harinas"] = lista_harinas

        componente = hass.data.get("select")
        if componente and hasattr(componente, "entities"):
            for entidad in componente.entities:
                cambiado = False
                
                clave = getattr(entidad, "_clave", "")
                eid = entidad.entity_id

                if clave in ["selector_harina_1", "selector_harina_2", "selector_harina_3"] or eid in [
                    "select.selector_harina_1",
                    "select.selector_harina_2",
                    "select.selector_harina_3",
                    "select.harina_principal_1",
                    "select.harina_secundaria_2",
                    "select.harina_secundaria_3",
                ]:
                    entidad._options = lista_bascula
                    entidad._attr_options = lista_bascula
                    if getattr(entidad, "_current_option", None) not in lista_bascula:
                        if "1" in clave or "1" in eid:
                            entidad._current_option = "HARINA 1"
                        elif "2" in clave or "2" in eid:
                            entidad._current_option = "HARINA 2"
                        else:
                            entidad._current_option = "HARINA 3"
                    cambiado = True

                elif clave == "retirar_harina_del_inventario" or eid in [
                    "select.porcentaje_panadero_pan_select_retirar_harina_del_inventario",
                    "select.retirar_harina_del_inventario",
                ]:
                    entidad._options = lista_purga
                    entidad._attr_options = lista_purga
                    if getattr(entidad, "_current_option", None) not in lista_purga:
                        entidad._current_option = "---"
                    cambiado = True

                if cambiado:
                    entidad.async_write_ha_state()

        hass.bus.fire("porcentaje_panadero_harinas_actualizadas", {})

    except Exception as ex:
        _LOGGER.error("No se pudo sincronizar de forma nativa la lista de harinas en las entidades: %s", ex)

# ==========================================
#   BACKUP, IMPORTACIÓN Y RESET DE FÓRMULAS
# ==========================================

CLAVES_FORMULA_PERMITIDAS = {
    "masa_final_objetivo": float,
    "harina_1": float,
    "harina_2": float,
    "harina_3": float,
    "harina_1_nombre": str,
    "harina_2_nombre": str,
    "harina_3_nombre": str,
    "agua_hidratacion": float,
    "sal": float,
    "levadura": float,
    "tipo_levadura": str,
    "prefermento": float,
    "tipo_de_prefermento": str,
    "inoculo_masa_madre": float,
    "hidratacion_masa_madre": float,
    "harina_para_prefermento": str,
    "levadura_prefermento": float,
    "tang_zhong": float,
    "base_tang_zhong": str,
    "habilitar_ingredientes_extras": bool,
    "malta": float,
    "azucar": float,
    "aove": float,
    "mantequilla": float,
    "leche_en_polvo": float,
    "leche_liquida": float,
    "huevo": float,
    "calcular_hidratacion_real": bool,
    "notas": str,
    "modo_piezas": bool,
    "num_piezas": int,
    "peso_pieza": int,
}


async def restaurar_formulas_fabrica_service(call: ServiceCall):
    """Elimina el Store de fórmulas y recarga la integración para restaurar el catálogo original."""
    from . import const
    hass = call.hass

    store_formulas = hass.data[DOMAIN]["store_formulas"]
    await store_formulas.async_remove()

    const.RECETA_ACTIVA_MEMORIA = "---"
    const.NOTAS_ACTIVA_MEMORIA = ""
    await async_guardar_sesion_disco(hass)
    
    _LOGGER.info("Catálogo de fórmulas eliminado. Recargando integración para restaurar valores de fábrica.")

    entry_id = hass.data[DOMAIN].get("entry_id")
    if entry_id:
        hass.async_create_task(hass.config_entries.async_reload(entry_id))


async def exportar_formula_service(call: ServiceCall) -> dict:
    """Devuelve en formato JSON limpio la fórmula solicitada o todo el catálogo."""
    from . import const
    hass = call.hass

    nombre_solicitado = call.data.get("nombre")
    formulas = hass.data[DOMAIN].get("formulas", {})

    if nombre_solicitado == "__TODAS__":
        catalogo = {}
        for fid, fdatos in formulas.items():
            nombre_bonito = str(fdatos.get("nombre_display") or fid.replace("_", " ").upper())
            catalogo[nombre_bonito] = dict(fdatos)
        return {
            "app": "porcentaje_panadero",
            "tipo": "backup_completo",
            "version": 1,
            "formulas": catalogo,
        }

    objetivo = nombre_solicitado or const.RECETA_ACTIVA_MEMORIA
    if objetivo and str(objetivo).strip() not in ["", "---", "unknown", "unavailable"]:
        nombre_limpio = str(objetivo).strip()
        nombre_id = nombre_limpio.replace(" ", "_").lower()
        if nombre_id in formulas:
            return {
                "app": "porcentaje_panadero",
                "tipo": "formula_unica",
                "version": 1,
                "nombre": nombre_limpio,
                "datos": dict(formulas[nombre_id]),
            }

    return {
        "app": "porcentaje_panadero",
        "tipo": "formula_unica",
        "version": 1,
        "nombre": "Formula Personalizada",
        "datos": obtener_datos_interfaz(hass),
    }


def _sanitizar_datos_formula(datos_raw: dict) -> dict:
    datos_limpios = {}
    for clave, tipo_esperado in CLAVES_FORMULA_PERMITIDAS.items():
        if clave not in datos_raw:
            continue
        val = datos_raw[clave]
        try:
            if tipo_esperado is float:
                datos_limpios[clave] = float(val)
            elif tipo_esperado is bool:
                datos_limpios[clave] = bool(val)
            elif tipo_esperado is int:
                datos_limpios[clave] = int(float(val))
            elif tipo_esperado is str:
                datos_limpios[clave] = str(val)
        except (ValueError, TypeError):
            continue
    return datos_limpios


async def importar_formula_service(call: ServiceCall):
    """Valida e importa 1 fórmula o un backup completo desde JSON al Store."""
    from . import const
    hass = call.hass

    nombre_raw = str(call.data.get("nombre", "")).strip()
    datos_raw = call.data.get("datos")

    if not isinstance(datos_raw, dict):
        raise ServiceValidationError("El archivo JSON no tiene una estructura válida.")

    store = hass.data[DOMAIN]["store_formulas"]
    data = hass.data[DOMAIN]["formulas"]

    if "formulas" in datos_raw and isinstance(datos_raw["formulas"], dict):
        importadas = 0
        ultima_nombre = None
        for nom_item, f_datos in datos_raw["formulas"].items():
            if not isinstance(f_datos, dict) or "agua_hidratacion" not in f_datos:
                continue
            limpios = _sanitizar_datos_formula(f_datos)
            nom_clean = str(nom_item).strip()
            if not nom_clean:
                continue
            fid = nom_clean.replace(" ", "_").lower()
            data[fid] = limpios
            importadas += 1
            ultima_nombre = nom_clean

        if importadas == 0:
            raise ServiceValidationError("No se encontraron fórmulas válidas en el backup.")

        data = dict(sorted(data.items(), key=lambda x: x[0].lower()))
        hass.data[DOMAIN]["formulas"] = data
        await store.async_save(data)
        _LOGGER.info("Importadas %d fórmulas desde backup JSON.", importadas)

        componente_select = hass.data.get("select")
        if componente_select and hasattr(componente_select, "entities"):
            for entidad in componente_select.entities:
                if entidad.entity_id == "select.formula_de_receta":
                    await entidad.async_recargar_recetas()

        hass.bus.fire("porcentaje_panadero_recetas_actualizadas", {})
        return

    if not nombre_raw or nombre_raw in ["---", "unknown", "unavailable"]:
        raise ServiceValidationError("El archivo JSON no contiene un nombre de fórmula válido.")

    if "agua_hidratacion" not in datos_raw:
        raise ServiceValidationError("El archivo JSON no tiene una estructura válida de Porcentaje Panadero.")

    datos_limpios = _sanitizar_datos_formula(datos_raw)

    nombre_final = nombre_raw
    nombre_id = nombre_final.replace(" ", "_").lower()

    if nombre_id in data:
        contador = 2
        while f"{nombre_id}_importada_{contador}" in data:
            contador += 1
        sufijo = "importada" if f"{nombre_id}_importada" not in data else f"importada_{contador}"
        nombre_final = f"{nombre_raw} ({sufijo})"
        nombre_id = nombre_final.replace(" ", "_").lower()

    data[nombre_id] = datos_limpios
    data = dict(sorted(data.items(), key=lambda x: x[0].lower()))
    hass.data[DOMAIN]["formulas"] = data
    await store.async_save(data)
    _LOGGER.info("Fórmula '%s' importada y guardada con éxito.", nombre_id)

    const.RECETA_ACTIVA_MEMORIA = nombre_final

    componente_select = hass.data.get("select")
    if componente_select and hasattr(componente_select, "entities"):
        for entidad in componente_select.entities:
            if entidad.entity_id == "select.formula_de_receta":
                await entidad.async_recargar_recetas()

    hass.bus.fire("porcentaje_panadero_recetas_actualizadas", {})
    await asyncio.sleep(0.1)

    if hass.states.get("select.formula_de_receta") is not None:
        await hass.services.async_call("select", "select_option", {
            "entity_id": "select.formula_de_receta",
            "option": nombre_final
        })
        
    await async_guardar_sesion_disco(hass)
    
# =============================
#   CATEGORÍA Y PANEL LATERAL
# =============================

async def _async_asignar_categoria_entidades(hass: HomeAssistant, entry: ConfigEntry) -> None:
    """Crea la categoría traducida y agrupa en ella todos los helpers de la integración."""
    try:
        cat_reg = cr.async_get(hass)
        ent_reg = er.async_get(hass)

        is_en = str(hass.config.language or "es").lower().startswith("en")
        nombre_categoria = "Baker's Percentage" if is_en else "Porcentaje Panadero"
        categoria_id = None

        for cat in cat_reg.async_list_categories(scope="entity"):
            if cat.name.lower() in ["porcentaje panadero", "baker's percentage", "bakery percentage"]:
                categoria_id = cat.category_id
                if cat.name != nombre_categoria:
                    cat_reg.async_update(categoria_id, scope="entity", name=nombre_categoria)
                break

        if categoria_id is None:
            nueva_cat = cat_reg.async_create(
                name=nombre_categoria,
                scope="entity",
                icon="mdi:baguette",
            )
            categoria_id = nueva_cat.category_id

        entidades_integracion = er.async_entries_for_config_entry(ent_reg, entry.entry_id)
        for entidad in entidades_integracion:
            if entidad.categories.get("entity") != categoria_id:
                ent_reg.async_update_entity(
                    entidad.entity_id,
                    categories={**entidad.categories, "entity": categoria_id},
                )
    except Exception as ex:
        _LOGGER.warning("No se pudo asignar automáticamente la categoría de entidades: %s", ex)

async def _async_registrar_panel_lateral(hass: HomeAssistant) -> None:
    """Registra el dashboard automático de Porcentaje Panadero en la barra lateral de Home Assistant."""
    manifest_path = Path(__file__).parent / "manifest.json"
    try:
        manifest_data = await hass.async_add_executor_job(
            lambda: json.loads(manifest_path.read_text(encoding="utf-8"))
        )
        version = manifest_data.get("version", "6.0.3")
    except Exception:
        version = "6.0.3"

    url_js = f"/porcentaje_panadero_ui/porcentaje-panadero-card.js?v={version}"
    is_en = str(hass.config.language or "es").lower().startswith("en")
    titulo_panel = "Baker's Percentage" if is_en else "Porcentaje Panadero"

    try:
        await panel_custom.async_register_panel(
            hass=hass,
            webcomponent_name="porcentaje-panadero-dashboard-panel",
            frontend_url_path="porcentaje-panadero",
            module_url=url_js,
            sidebar_title=titulo_panel,
            sidebar_icon="mdi:baguette",
            require_admin=False,
        )
    except ValueError:
        pass

class PorcentajePanaderoPdfView(HomeAssistantView):
    """Sirve el PDF generado con Content-Disposition y nombre real de archivo para WebView móvil."""

    url = "/api/porcentaje_panadero/pdf/{filename}"
    name = "api:porcentaje_panadero:pdf"
    requires_auth = False

    async def get(self, request: web.Request, filename: str) -> web.Response:
        hass = request.app["hass"]
        pdf_cache = hass.data.get(DOMAIN, {}).get("pdf_cache", {})
        pdf_bytes = pdf_cache.get(filename)
        if not pdf_bytes:
            return web.Response(status=404, text="PDF expirado o no encontrado")

        safe_name = Path(filename).name
        return web.Response(
            body=pdf_bytes,
            content_type="application/pdf",
            headers={
                "Content-Disposition": f'attachment; filename="{safe_name}"',
                "Cache-Control": "no-store",
            },
        )
