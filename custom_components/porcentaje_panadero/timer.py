import logging
from datetime import timedelta
from homeassistant.components.timer import Timer, DOMAIN as TIMER_DOMAIN
from homeassistant.core import HomeAssistant
from homeassistant.helpers.entity_component import EntityComponent

from .const import DOMAIN

_LOGGER = logging.getLogger(__name__)

TAG_NOTIF_TIMER = "porcentaje_panadero_timer"
ACCION_OK_TIMER = "PP_TIMER_OK"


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


async def async_limpiar_notificacion_movil(hass: HomeAssistant) -> None:
    """Borra la notificación del móvil cuando se limpia desde HA o la tarjeta."""
    t_cfg = hass.data.get(DOMAIN, {}).get("timer_estado", {})
    destino = str(t_cfg.get("destino_notify", "")).strip()
    servicios_notify = hass.services.async_services().get("notify", {})
    if destino and destino in servicios_notify:
        try:
            await hass.services.async_call(
                "notify",
                destino,
                {
                    "message": "clear_notification",
                    "data": {"tag": TAG_NOTIF_TIMER},
                },
            )
        except Exception as ex:
            _LOGGER.debug("No se pudo limpiar la notificación en notify.%s: %s", destino, ex)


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
        """Se ejecuta al registrar la entidad y escucha el fin de etapa y acciones del móvil."""
        await super().async_added_to_hass()

        async def _al_terminar_timer(event) -> None:
            if event.data.get("entity_id") == self.entity_id:
                await self._async_gestionar_fin_etapa()

        async def _al_pulsar_accion_movil(event) -> None:
            if event.data.get("action") == ACCION_OK_TIMER:
                await self._async_confirmar_y_limpiar_alerta()

        async def _al_descartar_notif_android(event) -> None:
            if event.data.get("tag") == TAG_NOTIF_TIMER:
                await self._async_confirmar_y_limpiar_alerta()

        self.async_on_remove(
            self.hass.bus.async_listen("timer.finished", _al_terminar_timer)
        )
        self.async_on_remove(
            self.hass.bus.async_listen("mobile_app_notification_action", _al_pulsar_accion_movil)
        )
        self.async_on_remove(
            self.hass.bus.async_listen("mobile_app_notification_cleared", _al_descartar_notif_android)
        )

    async def _async_confirmar_y_limpiar_alerta(self) -> None:
        """Limpia el banner en pantalla, la notificación persistente de HA y el aviso del móvil."""
        from . import async_guardar_sesion_disco

        t_cfg = self.hass.data.get(DOMAIN, {}).get("timer_estado")
        if t_cfg is not None:
            t_cfg["alerta_texto"] = ""

        await self.hass.services.async_call(
            "persistent_notification",
            "dismiss",
            {"notification_id": TAG_NOTIF_TIMER},
        )
        await async_limpiar_notificacion_movil(self.hass)
        self.async_write_ha_state()
        await async_guardar_sesion_disco(self.hass)

    async def _async_gestionar_fin_etapa(self) -> None:
        from . import async_guardar_sesion_disco

        t_cfg = self.hass.data.get(DOMAIN, {}).setdefault("timer_estado", {})
        etapa = int(t_cfg.get("etapa_actual", 1))
        total = int(t_cfg.get("total_etapas", 1))
        mins = int(t_cfg.get("minutos", 30))
        is_en = str(self.hass.config.language or "es").lower().startswith("en")

        msg = f"Stage {etapa} of {total} finished" if is_en else f"Etapa {etapa} de {total} completada"
        titulo_notif = "Baker's Percentage" if is_en else "Porcentaje Panadero"
        titulo_boton_ok = "OK" if is_en else "ENTENDIDO"

        t_cfg["alerta_texto"] = msg
        if etapa < total:
            t_cfg["etapa_actual"] = etapa + 1
            self.async_start(timedelta(minutes=mins))
        else:
            t_cfg["etapa_actual"] = 1
        self.async_write_ha_state()

        destino = str(t_cfg.get("destino_notify", "")).strip()
        servicios_notify = self.hass.services.async_services().get("notify", {})
        if destino and destino in servicios_notify:
            es_ios = False
            try:
                from homeassistant.helpers import device_registry as dr
                from homeassistant.util import slugify
                dev_reg = dr.async_get(self.hass)
                slug_objetivo = destino.replace("mobile_app_", "")
                for ma_entry in self.hass.config_entries.async_entries("mobile_app"):
                    for dev in dr.async_entries_for_config_entry(dev_reg, ma_entry.entry_id):
                        nombres_slug = [
                            slugify(str(dev.name_by_user or "")),
                            slugify(str(dev.name or "")),
                        ]
                        if slug_objetivo in nombres_slug:
                            os_str = str(dev.os_name or "").lower()
                            mod_str = str(dev.model or "").lower()
                            if any(k in os_str or k in mod_str for k in ["ios", "iphone", "ipad", "ipados"]):
                                es_ios = True
                            break
            except Exception:
                pass

            acciones_notif = [
                {
                    "action": ACCION_OK_TIMER,
                    "title": titulo_boton_ok,
                }
            ]

            if es_ios:
                payload_push = {
                    "title": titulo_notif,
                    "message": f"🔔 {msg}",
                    "data": {
                        "tag": TAG_NOTIF_TIMER,
                        "actions": acciones_notif,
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
                        "tag": TAG_NOTIF_TIMER,
                        "sticky": True,
                        "ttl": 0,
                        "priority": "high",
                        "importance": "high",
                        "channel": "alarm_stream",
                        "vibrationPattern": "100, 300, 100, 300, 100, 500",
                        "clickAction": "noAction",
                        "actions": acciones_notif,
                    },
                }

            self.hass.async_create_task(
                self.hass.services.async_call("notify", destino, payload_push)
            )

        self.hass.async_create_task(
            self.hass.services.async_call("persistent_notification", "create", {
                "title": titulo_notif,
                "message": f"🔔 {msg}",
                "notification_id": TAG_NOTIF_TIMER,
            })
        )
        await async_guardar_sesion_disco(self.hass)
