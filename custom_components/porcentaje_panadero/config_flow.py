import logging
import voluptuous as vol
from homeassistant import config_entries
from homeassistant.core import callback
from homeassistant.helpers import entity_registry as er
from .const import DOMAIN

_LOGGER = logging.getLogger(__name__)

class PorcentajePanaderoConfigFlow(config_entries.ConfigFlow, domain=DOMAIN):
    """Maneja el flujo de configuración nativo de la integración."""
    
    VERSION = 1

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: config_entries.ConfigEntry):
        """Devuelve el flujo de opciones para activar o desactivar el panel lateral."""
        return PorcentajePanaderoOptionsFlow(config_entry)

    async def async_step_user(self, user_input=None):
        """Primer paso cuando el usuario añade la integración desde la interfaz."""
        if self._async_current_entries():
            return self.async_abort(reason="single_instance_allowed")

        errores = {}

        if user_input is not None:
            if user_input.get("usar_sensor_fisico") and user_input.get("entidad_termometro") == "manual":
                errores["base"] = "sensor_no_seleccionado"
            else:
                return self.async_create_entry(
                    title="Porcentaje Panadero",
                    data=user_input
                )

        registro_entidades = er.async_get(self.hass)
        sensores_temperatura = ["manual"]

        for entidad in registro_entidades.entities.values():
            if entidad.domain == "sensor":
                if entidad.device_class == "temperature" or "temperature" in entidad.entity_id:
                    sensores_temperatura.append(entidad.entity_id)

        esquema_datos = vol.Schema({
            vol.Required("usar_sensor_fisico", default=False): bool,
            vol.Required("entidad_termometro", default="manual"): vol.In(sensores_temperatura),
            vol.Required("mostrar_panel_lateral", default=True): bool,
        })

        return self.async_show_form(
            step_id="user",
            data_schema=esquema_datos,
            errors=errores
        )

class PorcentajePanaderoOptionsFlow(config_entries.OptionsFlow):
    """Permite activar o desactivar el panel lateral desde Ajustes > Configurar."""

    def __init__(self, config_entry: config_entries.ConfigEntry):
        self._config_entry = config_entry

    async def async_step_init(self, user_input=None):
        if user_input is not None:
            return self.async_create_entry(title="", data=user_input)

        actual = self._config_entry.options.get(
            "mostrar_panel_lateral",
            self._config_entry.data.get("mostrar_panel_lateral", True)
        )

        esquema = vol.Schema({
            vol.Required("mostrar_panel_lateral", default=actual): bool,
        })

        return self.async_show_form(step_id="init", data_schema=esquema)
