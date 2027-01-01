import logging
from datetime import timedelta
from homeassistant.components.timer import Timer, DOMAIN as TIMER_DOMAIN
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_component import EntityComponent

from .const import DOMAIN

_LOGGER = logging.getLogger(__name__)

async def async_setup_timer_entity(hass: HomeAssistant) -> None:
    """Crea y registra la entidad nativa timer.porcentaje_panadero."""
    t_cfg = hass.data.get(DOMAIN, {}).get("timer_estado", {})
    mins = int(t_cfg.get("minutos", 30))
    duracion_str = f"{mins // 60:02d}:{mins % 60:02d}:00"

    component = EntityComponent(_LOGGER, TIMER_DOMAIN, hass)
    entidad_timer = PanObradorTimer(
        hass,
        {
            "id": "porcentaje_panadero",
            "name": "Porcentaje Panadero",
            "icon": "mdi:timer-outline",
            "duration": duracion_str,
            "restore": True,
        },
    )
    hass.data[DOMAIN]["timer_entity"] = entidad_timer
    await component.async_add_entities([entidad_timer])

class PanObradorTimer(Timer):
    """Entidad oficial timer.porcentaje_panadero con soporte de etapas/pliegues y aviso móvil."""

    editable = False

    def __init__(self, hass: HomeAssistant, config: dict):
        super().__init__(config)
        self.hass = hass
        self.entity_id = "timer.porcentaje_panadero"

    @property
    def extra_state_attributes(self) -> dict:
        attrs = dict(super().extra_state_attributes or {})
        t_cfg = self.hass.data.get(DOMAIN, {}).get("timer_estado", {})
        attrs["minutos"] = int(t_cfg.get("minutos", 30))
        attrs["etapa_actual"] = int(t_cfg.get("etapa_actual", 1))
        attrs["total_etapas"] = int(t_cfg.get("total_etapas", 4))
        attrs["alerta_texto"] = str(t_cfg.get("alerta_texto", ""))
        attrs["destino_notify"] = str(t_cfg.get("destino_notify", ""))
        if self.state == "active" and self._end is not None:
            import homeassistant.util.dt as dt_util
            attrs["remaining_secs"] = max(0.0, (self._end - dt_util.utcnow()).total_seconds())
        elif self.state == "paused" and self._remaining is not None:
            attrs["remaining_secs"] = max(0.0, self._remaining.total_seconds())
        else:
            attrs["remaining_secs"] = float(int(t_cfg.get("minutos", 30)) * 60)
        return attrs

    async def async_added_to_hass(self) -> None:
        """Se ejecuta al registrar la entidad y escucha el evento oficial timer.finished."""
        await super().async_added_to_hass()

        async def _al_terminar_timer(event) -> None:
            if event.data.get("entity_id") == self.entity_id:
                await self._async_gestionar_fin_etapa()

        self.async_on_remove(
            self.hass.bus.async_listen("timer.finished", _al_terminar_timer)
        )

    async def _async_gestionar_fin_etapa(self) -> None:
        from . import async_guardar_sesion_disco

        t_cfg = self.hass.data.get(DOMAIN, {}).setdefault("timer_estado", {})
        etapa = int(t_cfg.get("etapa_actual", 1))
        total = int(t_cfg.get("total_etapas", 1))
        mins = int(t_cfg.get("minutos", 30))
        is_en = str(self.hass.config.language or "es").lower().startswith("en")

        msg = f"Stage {etapa} of {total} finished" if is_en else f"Etapa {etapa} de {total} completada"

        titulo_notif = "Baker's Percentage" if is_en else "Porcentaje Panadero"
        await self.hass.services.async_call("persistent_notification", "create", {
            "title": titulo_notif,
            "message": f"🔔 {msg}",
            "notification_id": "porcentaje_panadero_timer",
        })

        destino = str(t_cfg.get("destino_notify", "")).strip()
        servicios_notify = self.hass.services.async_services().get("notify", {})
        if destino and destino in servicios_notify:
            es_ios = False
            try:
                from homeassistant.helpers import device_registry as dr
                dev_reg = dr.async_get(self.hass)
                slug_objetivo = destino.replace("mobile_app_", "").replace("_", " ").lower()
                for dev in dev_reg.devices:
                    if "mobile_app" in [ident[0] for ident in dev.identifiers]:
                        nombre_dev = str(dev.name_by_user or dev.name or "").lower()
                        if slug_objetivo in nombre_dev or nombre_dev.replace(" ", "_") in destino:
                            os_str = str(dev.os_name or dev.model or "").lower()
                            if any(k in os_str for k in ["ios", "iphone", "ipad", "ipados"]):
                                es_ios = True
                            break
            except Exception:
                pass

            if es_ios:
                payload_push = {
                    "title": titulo_notif,
                    "message": f"🔔 {msg}",
                    "data": {
                        "tag": "porcentaje_panadero_timer",
                        "url": "/porcentaje-panadero",
                        "push": {
                            "interruption-level": "time-sensitive",
                            "sound": "default",
                        },
                    },
                }
            else:
                payload_push = {
                    "title": titulo_notif,
                    "message": f"🔔 {msg}",
                    "data": {
                        "tag": "porcentaje_panadero_timer",
                        "ttl": 0,
                        "priority": "high",
                        "channel": "alarm_stream",
                        "importance": "high",
                        "vibrationPattern": "100, 300, 100, 300, 100, 500",
                        "clickAction": "/porcentaje-panadero",
                    },
                }

            try:
                await self.hass.services.async_call("notify", destino, payload_push)
            except Exception as ex:
                _LOGGER.debug("No se pudo enviar push a notify.%s: %s", destino, ex)

        t_cfg["alerta_texto"] = msg
        if etapa < total:
            t_cfg["etapa_actual"] = etapa + 1
            self.async_start(timedelta(minutes=mins))
        else:
            t_cfg["etapa_actual"] = 1

        self.async_write_ha_state()
        await async_guardar_sesion_disco(self.hass)
