import logging
import voluptuous as vol
from homeassistant import config_entries
from homeassistant.core import callback
from homeassistant.helpers import entity_registry as er
from .const import DOMAIN

_LOGGER = logging.getLogger(__name__)


def _obtener_sensores_temperatura(hass) -> list[str]:
    registro_entidades = er.async_get(hass)
    sensores_temperatura = ["manual"]
    for entidad in registro_entidades.entities.values():
        if entidad.domain == "sensor":
            if entidad.device_class == "temperature" or "temperature" in entidad.entity_id:
                sensores_temperatura.append(entidad.entity_id)
    return sensores_temperatura


class PorcentajePanaderoConfigFlow(config_entries.ConfigFlow, domain=DOMAIN):
    """Maneja el flujo de configuración nativo de la integración."""

    VERSION = 1

    @staticmethod
    @callback
    def async_get_options_flow(config_entry: config_entries.ConfigEntry):
        """Devuelve el flujo de opciones para configurar panel lateral y sensor de temperatura."""
        return PorcentajePanaderoOptionsFlow()

    async def async_step_user(self, user_input=None):
        """Primer paso cuando el usuario añade la integración desde la interfaz."""
        if self._async_current_entries():
            return self.async_abort(reason="single_instance_allowed")

        errores = {}

        if user_input is not None:
            if user_input.get("usar_sensor_fisico") and user_input.get("entidad_termometro") == "manual":
                errores["base"] = "sensor_no_seleccionado"
            else:
                if not user_input.get("usar_sensor_fisico"):
                    user_input["entidad_termometro"] = "manual"
                return self.async_create_entry(
                    title="Porcentaje Panadero",
                    data=user_input
                )

        sensores_temperatura = _obtener_sensores_temperatura(self.hass)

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
    """Permite cambiar el sensor de temperatura y el panel lateral desde Ajustes > Configurar."""

    async def async_step_init(self, user_input=None):
        errores = {}
        sensores_temperatura = _obtener_sensores_temperatura(self.hass)

        if user_input is not None:
            if user_input.get("usar_sensor_fisico") and user_input.get("entidad_termometro") == "manual":
                errores["base"] = "sensor_no_seleccionado"
            else:
                if not user_input.get("usar_sensor_fisico"):
                    user_input["entidad_termometro"] = "manual"
                return self.async_create_entry(title="", data=user_input)

        actual_fisico = self.config_entry.options.get(
            "usar_sensor_fisico",
            self.config_entry.data.get("usar_sensor_fisico", False),
        )
        actual_term = self.config_entry.options.get(
            "entidad_termometro",
            self.config_entry.data.get("entidad_termometro", "manual"),
        )
        if actual_term not in sensores_temperatura:
            actual_term = "manual"

        actual_panel = self.config_entry.options.get(
            "mostrar_panel_lateral",
            self.config_entry.data.get("mostrar_panel_lateral", True),
        )

        esquema = vol.Schema({
            vol.Required("usar_sensor_fisico", default=actual_fisico): bool,
            vol.Required("entidad_termometro", default=actual_term): vol.In(sensores_temperatura),
            vol.Required("mostrar_panel_lateral", default=actual_panel): bool,
        })

        return self.async_show_form(
            step_id="init",
            data_schema=esquema,
            errors=errores,
        )
