const escapeHtml = (str) => String(str ?? '')
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&#39;');



// PorcentajePanaderoFormulaCard

class PorcentajePanaderoFormulaCard extends HTMLElement {
  constructor() { 
    super(); 
    this.attachShadow({ mode: 'open' }); 
    this._htmlInyectado = false; 
    this._marcados = this._cargarMarcados();
    this._ultimaRecetaCheck = null;
  }

  _cargarMarcados() {
    try {
      const raw = sessionStorage.getItem('pp_ingredientes_marcados');
      return raw ? JSON.parse(raw) : {};
    } catch (e) {
      return {};
    }
  }

  _guardarMarcados() {
    try {
      sessionStorage.setItem('pp_ingredientes_marcados', JSON.stringify(this._marcados));
    } catch (e) {}
  }

  _limpiarMarcados() {
    this._marcados = {};
    this._guardarMarcados();
  }
  
  set hass(hass) { 
    this._hass = hass; 
    if (!this.content) this.initCard(); 
    this.updateCard(); 
  }
  
  setConfig(config) { 
    this.config = config; 
  }

    initCard() {
        const style = document.createElement('style');
        style.textContent = `
            ha-card { padding: 16px; font-family: var(--paper-font-body1_-_font-family, inherit); box-sizing: border-box; }
            .control-header { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 16px; width: 100%; box-sizing: border-box; }
            .select-formula-receta { flex: 1; padding: 10px; border-radius: 8px; border: 1px solid var(--divider-color, #ccc); background-color: var(--card-background-color, #fff); color: var(--primary-text-color); font-size: 14px; font-weight: bold; width: 60%; }
            .btn-reset-receta { background-color: var(--error-color, #db4437); color: white; border: none; padding: 10px 14px; border-radius: 8px; font-weight: bold; cursor: pointer; font-size: 13px; white-space: nowrap; }
            .obrador-title { font-size: 18px; font-weight: bold; margin-bottom: 12px; display: flex; color: var(--primary-text-color); width: 100%; align-items: center; }
            .panel-section { border-left: 3px solid var(--accent-color); padding-left: 10px; margin: 16px 0 8px 0; font-weight: bold; text-transform: uppercase; font-size: 14px; color: var(--accent-color); }
            .ingrediente-row { display: flex; justify-content: space-between; align-items: center; padding: 8px 0; border-bottom: 1px solid var(--divider-color, #e0e0e0); font-size: 14px !important; font-family: inherit !important; }
            .ingrediente-checkable { cursor: pointer; user-select: none; -webkit-tap-highlight-color: transparent; transition: opacity 0.15s ease; }
            .ingrediente-checked { opacity: 0.45; }
            .ingrediente-checked .ingrediente-nombre, .ingrediente-checked .ingrediente-gramos { text-decoration: line-through; }
            .check-badge { display: inline-block; width: 16px; color: var(--success-color, #4caf50); font-weight: bold; }
            .btn-limpiar-checks { background: transparent; border: 1px solid var(--divider-color, #ccc); color: var(--secondary-text-color); border-radius: 6px; padding: 3px 8px; font-size: 11px; font-weight: bold; cursor: pointer; text-transform: uppercase; display: none; }
            .btn-limpiar-checks:hover { color: var(--primary-text-color); border-color: var(--primary-text-color); }
            .ingrediente-nombre { font-weight: 500 !important; font-size: 14px !important; }
            .ingrediente-gramos { font-weight: bold !important; font-size: 16px !important; }
        `;

        const card = document.createElement('ha-card');
        this.content = document.createElement('div');
        card.appendChild(this.content);
        this.shadowRoot.appendChild(style);
        this.shadowRoot.appendChild(card);
        this._opcionesRellenadas = false;
    }

  updateCard() {
    if (!this._hass) return;
    const lang = this._hass.language || 'es', isEn = lang.startsWith('en');
    const selectReceta = this._hass.states['select.formula_de_receta'];
    const recetaSeleccionada = selectReceta?.state || '---';
    const opcionesRecetas = selectReceta?.attributes['options'] || [];
    
    let recetaActiva = this._hass.states['sensor.receta_en_el_obrador']?.state || '',
        recetaLimpia = recetaActiva.trim().toLowerCase();

    if (!recetaActiva || recetaLimpia === '---' || recetaLimpia === 'unknown' || recetaLimpia === 'none' || recetaLimpia === '') {
        recetaActiva = isEn ? 'EMPIRICAL METHOD !' : 'MÉTODO EMPÍRICO !';
    }

    const h1 = parseFloat(this._hass.states['sensor.pan_harina_1_neta']?.state || 0), 
          h2 = parseFloat(this._hass.states['sensor.pan_harina_2_neta']?.state || 0), 
          h3 = parseFloat(this._hass.states['sensor.pan_harina_3_neta']?.state || 0);
          
    const agua = parseFloat(this._hass.states['sensor.pan_agua_neta']?.state || 0), 
          sal = parseFloat(this._hass.states['sensor.pan_sal_neta']?.state || 0), 
          leva = parseFloat(this._hass.states['sensor.pan_levadura_neta']?.state || 0);
          
    const marcaH1 = this._hass.states['select.harina_principal_1']?.state || (isEn ? 'FLOUR 1' : 'HARINA 1');
    const tzTotal = parseFloat(this._hass.states['sensor.tang_zhong_total']?.state || 0),
          pctPref = parseFloat(this._hass.states['number.prefermento']?.state || 0);

    if (!this._htmlInyectado) {
        const titleYaml = this.config && this.config.title ? `<div style="font-size: 24px; font-weight: normal; color: var(--primary-text-color); margin-bottom: 16px; padding: 4px 0 12px 0;">${escapeHtml(this.config.title)}</div>` : '';
        
        this.content.innerHTML = `
            ${titleYaml}
            <div class="control-header">
                <select class="select-formula-receta" id="select-formula-card"></select>
                <button class="btn-reset-receta" id="btn-reset-card">${isEn ? 'RESET' : 'RESTABLECER'}</button>
            </div>
            <div class="obrador-title">
                <button class="btn-limpiar-checks" id="btn-limpiar-checks">${isEn ? 'UNCHECK ALL' : 'DESMARCAR'}</button>
                <span id="cabecera-receta-dinamica" style="font-size:14px !important; font-weight: normal; margin-left:auto; color:var(--secondary-text-color); text-transform: uppercase; letter-spacing: 0.5px;"></span>
            </div>
            <div id="bloque-tangzhong-dinamico"></div>
            <div id="bloque-prefermento-dinamico"></div>
            <div class="panel-section">${isEn ? 'FINAL KNEADING INGREDIENTS' : 'INGREDIENTES AMASADO FINAL'}</div>
            <div id="lista-ingredientes"></div>
        `;

        this.registrarEventosCard();
        this._htmlInyectado = true;
    }

    const activeEl = this.shadowRoot.activeElement;
    const selF = this.shadowRoot.getElementById('select-formula-card');
    if (selF) {
        const opcionesString = opcionesRecetas.join(',');
        if (!this._opcionesRellenadas || this._cacheOpciones !== opcionesString) {
            selF.innerHTML = ''; 

            const placeholderOpt = document.createElement('option');
            placeholderOpt.value = '';
            placeholderOpt.textContent = '';
            placeholderOpt.hidden = true;
            placeholderOpt.disabled = true;
            placeholderOpt.selected = true;
            selF.appendChild(placeholderOpt);

            opcionesRecetas.forEach(opt => {
                if (opt === '---' || opt === '') return;
                const option = document.createElement('option');
                option.value = opt;
                option.textContent = opt.toUpperCase();
                selF.appendChild(option);
            });
            this._opcionesRellenadas = true;
            this._cacheOpciones = opcionesString;
        }
        if (activeEl !== selF) {
            selF.value = '';
        }
    }

    if (this._ultimaRecetaCheck !== null && this._ultimaRecetaCheck !== recetaActiva) {
      this._limpiarMarcados();
    }
    this._ultimaRecetaCheck = recetaActiva;

    const cabeceraTexto = this.shadowRoot.getElementById('cabecera-receta-dinamica');
    if (cabeceraTexto) cabeceraTexto.textContent = recetaActiva;

    const btnLimpiarChecks = this.shadowRoot.getElementById('btn-limpiar-checks');
    if (btnLimpiarChecks) {
      const hayMarcados = Object.values(this._marcados).some(Boolean);
      btnLimpiarChecks.style.display = hayMarcados ? 'inline-block' : 'none';
    }

    const cf = (n, g, keyId = null) => {
      const clave = keyId || String(n).replace(/\s*\([^)]*\)/g, '').trim().toLowerCase();
      const marcado = Boolean(this._marcados[clave]);
      const checkIcon = marcado ? '<span class="check-badge">✓</span>' : '';
      return `<div class="ingrediente-row ingrediente-checkable ${marcado ? 'ingrediente-checked' : ''}" data-check-key="${escapeHtml(clave)}"><span class="ingrediente-nombre">${checkIcon}${escapeHtml(n)}</span><span class="ingrediente-gramos">${g ? `${escapeHtml(g)} g` : ''}</span></div>`;
    };

    const divTZ = this.shadowRoot.getElementById('bloque-tangzhong-dinamico');
    if (divTZ) {
      let hTZ = ''; 
      if (tzTotal > 0) {
        const tzHarina = parseFloat(this._hass.states['sensor.tang_zhong_total']?.attributes['harina_g'] || 0), tzLiquido = parseFloat(this._hass.states['sensor.tang_zhong_total']?.attributes['liquido_total_g'] || 0);
        const tzLeche = parseFloat(this._hass.states['sensor.tang_zhong_total']?.attributes['leche_utilizada_g'] || 0), tzAguaAsis = parseFloat(this._hass.states['sensor.tang_zhong_total']?.attributes['agua_asistencia_g'] || 0);
        const tzBase = this._hass.states['sensor.tang_zhong_total']?.attributes['base_solicitada'] || 'agua', pctTZ = parseFloat(this._hass.states['number.tang_zhong']?.state || 0), esM = (tzBase === 'leche' && tzLeche > 0 && tzAguaAsis > 0);
        hTZ += `<div class="panel-section" style="border-left-color:#ff9800;color:#ff9800;">${isEn ? 'TANG-ZHONG PREPARATION' : 'PREPARACION TANG-ZHONG'}</div>${cf('• ' + (isEn ? 'FLOUR TO SCALD' : 'HARINA A ESCALDAR') + ` (${pctTZ}%)`, tzHarina)}<div class="ingrediente-row"><span class="ingrediente-nombre">• ${isEn ? 'REQUIRED LIQUID (1:5)' : 'LIQUIDO REQUERIDO (1:5)'} [${tzBase.toUpperCase()}] ${esM ? '' : `(${pctTZ * 5}%)`}</span><span class="ingrediente-gramos">${esM ? '' : `${tzLiquido} g`}</span></div>`;
        if (esM) {
          const pL = tzLiquido > 0 ? Math.round((tzLeche / tzLiquido) * 100) : 0, pW = tzLiquido > 0 ? Math.round((tzAguaAsis / tzLiquido) * 100) : 0;
          hTZ += `<div class="ingrediente-row"><span class="ingrediente-nombre" style="padding-left:12px;color:var(--secondary-text-color);font-weight:500;">- ${isEn ? `MILK (${pL}%) (AVAILABLE)` : `LECHE (${pL}%) (DISPONIBLE)`}</span><span class="ingrediente-gramos" style="color:var(--primary-text-color);">${tzLeche} g</span></div><div class="ingrediente-row"><span class="ingrediente-nombre" style="padding-left:12px;color:var(--secondary-text-color);font-weight:500;">- ${isEn ? `WATER (${pW}%)` : `AGUA (${pW}%)`}</span><span class="ingrediente-gramos" style="color:var(--primary-text-color);">${tzAguaAsis} g</span></div><div style="background-color:rgba(255,152,0,0.1);padding:10px;border-radius:8px;color:#ff9800;margin-top:8px;border:1px solid rgba(255,152,0,0.2);"><div style="font-size:13px;font-weight:900;letter-spacing:1px;margin-bottom:4px;text-align:left;">⚠️ ${isEn ? 'ALERT' : 'ALERTA'}</div><div style="font-size:11px;font-weight:bold;opacity:0.9;line-height:1.3;text-align:center;">${isEn ? 'MIXED SCALDING: NOT ENOUGH MILK, WATER ADDED!' : 'ESCALDADO MIXTO: LECHE INSUFICIENTE, SE APORTA AGUA!'}</div></div>`;
        }
      } 
      divTZ.innerHTML = hTZ;
    }

    const divP = this.shadowRoot.getElementById('bloque-prefermento-dinamico');
    if (divP) {
      let hP = ''; if (pctPref > 0) {
        const tPref = (this._hass.states['select.tipo_de_prefermento']?.state || 'poolish').toLowerCase(), hPref = parseFloat(this._hass.states['sensor.pan_harina_prefermento']?.state || 0);
        const aPref = parseFloat(this._hass.states['sensor.pan_agua_prefermento']?.state || 0), lPref = parseFloat(this._hass.states['sensor.pan_levadura_prefermento']?.state || 0), inoculo = parseFloat(this._hass.states['sensor.pan_inoculo_masa_madre']?.state || 0);
        let nomS = isEn ? 'PREFERMENT PREPARATION' : 'PREPARACION DEL PREFERMENTO'; if (tPref === 'masa madre') nomS = isEn ? 'SOURDOUGH REFRESHMENT' : 'REFRESCO DE MASA MADRE'; else if (tPref === 'biga') nomS = isEn ? 'BIGA PREPARATION' : 'PREPARACION DE BIGA'; else if (tPref === 'poolish') nomS = isEn ? 'POOLISH PREPARATION' : 'PREPARACION DE POOLISH';
        hP += `<div class="panel-section" style="border-left-color: var(--primary-color); color: var(--primary-color);">${nomS}</div>`;
        if (tPref === 'masa madre') {
          const pctI = this._hass.states['sensor.porcentaje_inoculo_receta']?.state || '33.3';
          hP += cf(`${isEn ? 'SOURDOUGH INOCULUM' : 'INOCULO MASA MADRE'} (${pctI}%)`, inoculo, 'pref_inoculo');
        } else {
          const tL = (this._hass.states['button.alternar_fresca_seca']?.state || 'fresca').toUpperCase(), pL = this._hass.states['number.levadura_prefermento']?.state || '0';
          const textoLevaPref = isEn ? `${tL} YEAST` : `LEVADURA ${tL}`;
          hP += cf(`${textoLevaPref} (${pL}%)`, lPref, 'pref_levadura');
        }
		
        const pctHP = this._hass.states['sensor.harina_prefermentada']?.state || '0', 
              pctAP = this._hass.states['sensor.hidratacion_del_prefermento']?.state || '100';
        
        const gramosHarinaPrefermento = this._hass.states['sensor.pan_harina_prefermento']?.state || '0';
        const gramosAguaPrefermento = this._hass.states['sensor.pan_agua_prefermento']?.state || '0';
        const selectorHarinaPref = this._hass.states['select.harina_para_prefermento']?.state || 'harina 1';
        const prefLimpio = selectorHarinaPref.toLowerCase();

        const marcaH1 = this._hass.states['select.harina_principal_1']?.state || 'HARINA 1';
        const marcaH2 = this._hass.states['select.harina_secondary_2']?.state || this._hass.states['select.harina_secundaria_2']?.state || 'HARINA 2';
        const marcaH3 = this._hass.states['select.harina_secondary_3']?.state || this._hass.states['select.harina_secundaria_3']?.state || 'HARINA 3';

        let nombreHarinaPrefermento = marcaH1;
        if (prefLimpio.includes('2')) {
            nombreHarinaPrefermento = marcaH2;
        } else if (prefLimpio.includes('3')) {
            nombreHarinaPrefermento = marcaH3;
        }

        hP += cf(`${nombreHarinaPrefermento.toUpperCase()} (${pctHP}%)`, gramosHarinaPrefermento, 'pref_harina');
        hP += cf(`${isEn ? 'WATER' : 'AGUA'} (${pctAP}%)`, gramosAguaPrefermento, 'pref_agua');
      } divP.innerHTML = hP;
    }

    const lista = this.shadowRoot.getElementById('lista-ingredientes');

    if (lista) {
      let hI = ''; const pH1 = this._hass.states['sensor.porcentaje_neto_harina_1']?.state || '0', pH2 = this._hass.states['sensor.porcentaje_neto_harina_2']?.state || '0', pH3 = this._hass.states['sensor.porcentaje_neto_harina_3']?.state || '0';
      const pA = this._hass.states['sensor.porcentaje_hidratacion_final']?.state || '0', pS = this._hass.states['number.sal']?.state || '2', pL = this._hass.states['number.levadura']?.state || '0';
      const marcaH2 = this._hass.states['select.harina_secundaria_2']?.state || (isEn ? 'FLOUR 2' : 'HARINA 2'), marcaH3 = this._hass.states['select.harina_secundaria_3']?.state || (isEn ? 'FLOUR 3' : 'HARINA 3');
      const tLevaFinal = (this._hass.states['button.alternar_fresca_seca']?.state || 'fresca').toUpperCase();
      const textoLevaFinal = isEn ? `${tLevaFinal} YEAST` : `LEVADURA ${tLevaFinal}`;

      if (h1 > 0) hI += cf(`${marcaH1.toUpperCase()} (${pH1}%)`, h1); if (h2 > 0) hI += cf(`${marcaH2.toUpperCase()} (${pH2}%)`, h2); if (h3 > 0) hI += cf(`${marcaH3.toUpperCase()} (${pH3}%)`, h3);
      if (agua > 0) hI += cf(`${isEn ? 'WATER' : 'AGUA'} (${pA}%)`, agua); if (sal > 0) hI += cf(`${isEn ? 'SALT' : 'SAL'} (${pS}%)`, sal); 
      if (leva > 0 || parseFloat(pL) > 0) hI += cf(`${textoLevaFinal} (${pL}%)`, leva);
      if (pctPref > 0) { const tPrefReal = (this._hass.states['select.tipo_de_prefermento']?.state || 'POOLISH').toUpperCase(), totPrefPct = this._hass.states['sensor.pan_prefermento_total']?.state || '0', grPrefReales = this._hass.states['sensor.pan_prefermento_total']?.attributes['gramos_totales_reales'] || 0; if (grPrefReales > 0) hI += cf(`${tPrefReal} (${totPrefPct}%)`, grPrefReales); }
      if (tzTotal > 0) { const pctTZMando = this._hass.states['number.tang_zhong']?.state || '0'; hI += cf(`TANG-ZHONG (${pctTZMando}%)`, tzTotal); }
      const malta = parseFloat(this._hass.states['sensor.pan_malta']?.state || 0), azucar = parseFloat(this._hass.states['sensor.pan_azucar']?.state || 0), mantequilla = parseFloat(this._hass.states['sensor.pan_mantequilla']?.state || 0);
      const aove = parseFloat(this._hass.states['sensor.pan_aove']?.state || 0), leche = parseFloat(this._hass.states['sensor.pan_leche']?.state || 0), lechePolvo = parseFloat(this._hass.states['sensor.pan_leche_polvo']?.state || 0), huevo = parseFloat(this._hass.states['sensor.pan_huevo']?.state || 0);
      const pM = this._hass.states['number.malta']?.state || '0', pAz = this._hass.states['number.azucar']?.state || '0', pMant = this._hass.states['number.mantequilla']?.state || '0', pAo = this._hass.states['number.aove']?.state || '0', pLec = this._hass.states['number.leche_liquida']?.state || '0', pLecP = this._hass.states['number.leche_en_polvo']?.state || '0', pHu = this._hass.states['number.huevo']?.state || '0';
      if (malta > 0) hI += cf(`${isEn ? 'MALT' : 'MALTA'} (${pM}%)`, malta); if (azucar > 0) hI += cf(`${isEn ? 'SUGAR' : 'AZUCAR'} (${pAz}%)`, azucar); if (mantequilla > 0) hI += cf(`${isEn ? 'BUTTER' : 'MANTEQUILLA'} (${pMant}%)`, mantequilla);
      if (aove > 0) { let exA = isEn ? 'EVOO' : 'AOVE'; if (this._hass.states['sensor.receta_en_el_obrador']?.state?.toLowerCase().includes('detroit')) exA += isEn ? ' (grease pan)' : ' (engrasar molde)'; hI += cf(`${exA} (${pAo}%)`, aove); }
      if (leche > 0) hI += cf(`${isEn ? 'MILK' : 'LECHE'} (${pLec}%)`, leche); if (lechePolvo > 0) hI += cf(`${isEn ? 'MILK POWDER 26%' : 'LECHE EN POLVO 26%'} (${pLecP}%)`, lechePolvo); if (huevo > 0) hI += cf(`${isEn ? 'EGG' : 'HUEVO'} (${pHu}%)`, huevo);
      const pesoMasaTotal = parseFloat(this._hass.states['number.masa_final_objetivo']?.state || 1000).toFixed(0);
      const pSrvFormula = this._hass.states['sensor.receta_en_el_obrador']?.attributes?.piezas_estado;
      const esPorPiezas = Boolean(pSrvFormula?.modo_piezas);
      const nPiezas = Number(pSrvFormula?.num_piezas) || 1;
      const wPieza = Number(pSrvFormula?.peso_pieza) || 1000;

      hI += `<div class="panel-section" style="border-left-color:var(--accent-color);color:var(--accent-color);margin-top:20px;">${isEn?'TOTAL DOUGH WEIGHT':'PESO TOTAL DE LA MASA'}</div><div class="ingrediente-row" style="${esPorPiezas ? '' : 'border-bottom:none;'}"><span class="ingrediente-nombre" style="font-weight:bold;color:var(--primary-text-color);">${isEn?'CONSOLIDATED TOTAL':'PESO NETO TOTAL'}</span><span class="ingrediente-gramos" style="color:var(--accent-color,#ff9800);font-size:17px;font-weight:bold;margin-left:auto;">${pesoMasaTotal} g</span></div>`;

      if (esPorPiezas) {
        const lblDiv = isEn ? 'PIECES / UNIT WEIGHT' : 'PIEZAS / PESO UNIDAD';
        hI += `<div class="ingrediente-row" style="border-bottom:none;"><span class="ingrediente-nombre" style="font-weight:bold;color:var(--primary-text-color);">${lblDiv}</span><span class="ingrediente-gramos" style="color:var(--accent-color,#ff9800);font-size:17px;font-weight:bold;margin-left:auto;">${nPiezas} × ${wPieza} g</span></div>`;
      }

      lista.innerHTML = hI;
    }
  }
  
  registrarEventosCard() {
    this.shadowRoot.getElementById('btn-reset-card').addEventListener('click', () => {
      this._limpiarMarcados();
      this._hass.callService('button', 'press', { entity_id: 'button.restablecer_parametros_base' });
    });

    this.shadowRoot.getElementById('btn-limpiar-checks').addEventListener('click', () => {
      this._limpiarMarcados();
      this.updateCard();
    });

    this.content.addEventListener('click', (e) => {
      const row = e.target.closest('.ingrediente-checkable');
      if (!row) return;
      const key = row.dataset.checkKey;
      if (!key) return;
      this._marcados[key] = !this._marcados[key];
      this._guardarMarcados();
      this.updateCard();
    });

    this.shadowRoot.getElementById('select-formula-card').addEventListener('change', (e) => {
      const elegida = e.target.value;
      if (!elegida) return;
      this._limpiarMarcados();
      this._hass.callService('select', 'select_option', { entity_id: 'select.formula_de_receta', option: elegida });
      e.target.value = '';
    });
  }

  getCardSize() { return 6; }
  getGridOptions() { return { columns: 12, min_columns: 6 }; }
}
if (!customElements.get('porcentaje-panadero-formula-card')) {
  customElements.define('porcentaje-panadero-formula-card', PorcentajePanaderoFormulaCard);
}



// PorcentajePanaderoInfoCard

class PorcentajePanaderoInfoCard extends HTMLElement {
  constructor() { 
    super(); 
    this.attachShadow({ mode: 'open' }); 
    this._htmlInyectado = false; 
    this._pctAuxiliar = '';
    this._timerMinutos = 30;
    this._timerTotalEtapas = 4;
    this._timerEtapaActual = 1;
    this._timerFinTimestamp = 0;
    this._timerActivo = false;
    this._timerInterval = null;
  }

  set hass(hass) { 
    this._hass = hass; 
    if (!this.content) this.initCard(); 
    this.updateCard(); 
  }

  setConfig(config) { 
    this.config = config; 
  }

  disconnectedCallback() {
    if (this._timerInterval) {
      clearInterval(this._timerInterval);
      this._timerInterval = null;
    }
  }

  initCard() {
    const style = document.createElement('style');
    style.textContent = [
      'ha-card { padding: 16px; font-family: var(--paper-font-body1_-_font-family, inherit); box-sizing: border-box; }',
      '.panel-section { border-left: 3px solid var(--accent-color); padding-left: 10px; margin: 18px 0 8px 0; font-weight: bold; text-transform: uppercase; font-size: 14px; color: var(--accent-color); }',
      '.panel-section:first-of-type { margin-top: 0; }',
      '.ingrediente-row { display: flex; justify-content: space-between; align-items: center; padding: 8px 0; border-bottom: 1px solid var(--divider-color, #e0e0e0); font-size: 14px; }',
      '.ingrediente-row:last-child { border-bottom: none; }',
      '.ingrediente-nombre { font-weight: 500; }',
      '.ingrediente-gramos { font-weight: bold; font-size: 16px; }',
      '.aux-calc-box { margin-bottom: 16px; }',
      '.aux-calc-title { font-size: 12px; font-weight: bold; color: var(--secondary-text-color); text-transform: uppercase; letter-spacing: 0.5px; margin-bottom: 8px; display: flex; justify-content: space-between; align-items: center; }',
      '.aux-calc-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 10px 12px; border-radius: 10px; background-color: var(--secondary-background-color, rgba(0,0,0,0.03)); border: 1px solid var(--divider-color, rgba(0,0,0,0.1)); }',
      '.aux-input-wrap { position: relative; display: flex; align-items: center; width: 130px; flex-shrink: 0; }',
      '.aux-input { width: 100%; height: 38px; padding: 0 42px 0 10px; border-radius: 8px; border: 1px solid var(--divider-color); background: var(--card-background-color, #fff); color: var(--primary-text-color); font-size: 15px; font-weight: bold; box-sizing: border-box; }',
      '.aux-unit { position: absolute; right: 26px; font-size: 12px; font-weight: bold; color: var(--secondary-text-color); pointer-events: none; }',
      '.aux-clear-btn { position: absolute; right: 6px; width: 17px; height: 17px; border: none; border-radius: 50%; background: var(--divider-color); color: var(--primary-text-color); font-size: 10px; line-height: 1; font-weight: bold; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; padding: 0; }',
      '.aux-result { font-size: 18px; font-weight: bold; color: var(--accent-color, #ff9800); text-align: right; }',
      '.timer-box { margin-top: 16px; padding-top: 14px; border-top: 1px solid var(--divider-color, rgba(0,0,0,0.1)); }',
      '.timer-row-grp { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; }',
      '.timer-grp-lbl { font-size: 11px; font-weight: bold; color: var(--secondary-text-color); text-transform: uppercase; white-space: nowrap; }',
      '.timer-presets { display: flex; gap: 6px; flex-wrap: wrap; }',
      '.timer-preset-btn, .timer-rep-btn { border: 1px solid var(--divider-color); background: var(--secondary-background-color, rgba(0,0,0,0.03)); color: var(--primary-text-color); border-radius: 6px; padding: 5px 8px; font-size: 12px; font-weight: bold; cursor: pointer; min-width: 38px; text-align: center; }',
      '.timer-step-btn { border: 1px solid var(--divider-color); background: var(--secondary-background-color, #eee); color: var(--primary-text-color); border-radius: 6px; width: 28px; height: 28px; font-size: 15px; font-weight: bold; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; user-select: none; touch-action: manipulation; }',
      '.timer-preset-btn.active { background: var(--primary-color, #2196f3); color: #fff; border-color: var(--primary-color, #2196f3); }',
      '.timer-rep-btn.active { background: #ff9800; color: #fff; border-color: #ff9800; }',
      '.timer-panel { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 12px; border-radius: 10px; background: var(--secondary-background-color, rgba(0,0,0,0.03)); border: 1px solid var(--divider-color, rgba(0,0,0,0.1)); margin-top: 10px; }',
      '.timer-display { font-size: 24px; font-weight: bold; font-variant-numeric: tabular-nums; color: var(--primary-color, #2196f3); }',
      '.timer-etapa-info { font-size: 12px; color: var(--secondary-text-color); font-weight: bold; text-transform: uppercase; }',
      '.timer-btns { display: flex; gap: 6px; flex-wrap: wrap; justify-content: flex-end; }',
      '.btn-notas { height: 36px; padding: 0 16px; font-size: 12px; font-weight: bold; border: none; border-radius: 8px; cursor: pointer; color: white; text-transform: uppercase; display: inline-flex; align-items: center; gap: 6px; transition: opacity 0.15s ease; }',
      '.btn-notas:active { opacity: 0.8; }',
      '.btn-guardar { background-color: var(--success-color, #4caf50); }',
      '.btn-cancelar { background-color: var(--secondary-text-color, #757575); }',
      '.timer-alerta-banner { display: none; margin-top: 10px; padding: 10px 12px; border-radius: 8px; background: rgba(76, 175, 80, 0.15); border: 1px solid var(--success-color, #4caf50); color: var(--primary-text-color); font-size: 13px; font-weight: bold; align-items: center; justify-content: space-between; gap: 8px; }'
    ].join('\n');
    const card = document.createElement('ha-card'); 
    this.content = document.createElement('div');
    card.appendChild(this.content); 
    this.shadowRoot.appendChild(style); 
    this.shadowRoot.appendChild(card);
  }

  updateCard() {
    if (!this._hass) return; 
    const lang = this._hass.language || 'es'; 
    const isEn = lang.startsWith('en');

    const totHarinaG = this._hass.states['sensor.pan_harina_total']?.state || '0';
    const harinaTotalNum = parseFloat(totHarinaG || 0);
    const totHarinaPct = this._hass.states['sensor.porcentaje_harina_total']?.state || '100';
    const totAguaG = this._hass.states['sensor.pan_agua_total']?.state || '0';
    const totAguaPct = this._hass.states['number.agua_hidratacion']?.state || '0';
    const tzTotal = parseFloat(this._hass.states['sensor.tang_zhong_total']?.state || 0);
    const tzPct = parseFloat(this._hass.states['number.tang_zhong']?.state || 0);
    const pctPref = parseFloat(this._hass.states['number.prefermento']?.state || 0);
    const tipoPref = (this._hass.states['select.tipo_de_prefermento']?.state || 'poolish').toLowerCase();

    if (!this._htmlInyectado) {
      const titleYaml = this.config && this.config.title ? `<div style="font-size: 24px; font-weight: normal; color: var(--primary-text-color); margin-bottom: 16px; padding: 4px 0 12px 0;">${escapeHtml(this.config.title)}</div>` : '';

      this.content.innerHTML = `
        ${titleYaml}
        <div class="aux-calc-box">
          <div class="panel-section" style="border-left-color: #ff9800; color: #ff9800; margin-top: 0; display: flex; justify-content: space-between; align-items: center; gap: 8px;">
            <span>${isEn ? 'QUICK % ON TOTAL FLOUR' : 'CÁLCULO RÁPIDO SOBRE LA HARINA TOTAL'}</span>
          </div>
          <div class="aux-calc-row">
            <div class="aux-input-wrap">
              <input type="number" step="0.01" min="0" class="aux-input" id="input-aux-pct" placeholder="0">
              <span class="aux-unit">%</span>
              <button type="button" class="aux-clear-btn" id="btn-clear-aux" title="${isEn ? 'Clear' : 'Borrar'}">✕</button>
            </div>
            <div class="aux-result" id="val-aux-gramos">0.0 g</div>
          </div>
        </div>
        <div class="timer-box">
          <div class="panel-section" style="border-left-color: #ff9800; color: #ff9800; margin-top: 0;">${isEn ? 'SUMMARY' : 'RESUMEN'}</div>
          <div id="lista-totales-dinamica"></div>
        </div>
        <div class="timer-box">
          <div class="panel-section" style="border-left-color: #ff9800; color: #ff9800; margin-top: 0; display: flex; justify-content: space-between; align-items: center; gap: 8px;">
            <span>${isEn ? 'STAGE TIMER' : 'TEMPORIZADOR DE ETAPAS'}</span>
            <span id="timer-etapa-txt" class="timer-etapa-info"></span>
          </div>
          <div class="timer-row-grp">
            <span class="timer-grp-lbl">${isEn ? 'Time' : 'Tiempo'}</span>
            <div class="timer-presets">
              <button type="button" class="timer-step-btn" id="btn-timer-minus">−</button>
              <button type="button" class="timer-preset-btn" data-mins="15">15m</button>
              <button type="button" class="timer-preset-btn active" data-mins="30">30m</button>
              <button type="button" class="timer-preset-btn" data-mins="45">45m</button>
              <button type="button" class="timer-preset-btn" data-mins="60">60m</button>
              <button type="button" class="timer-step-btn" id="btn-timer-plus">+</button>
            </div>
          </div>
          <div class="timer-row-grp">
            <span class="timer-grp-lbl">${isEn ? 'Repetitions' : 'Repeticiones'}</span>
            <div class="timer-presets">
              <button type="button" class="timer-rep-btn" data-etapas="1">1</button>
              <button type="button" class="timer-rep-btn" data-etapas="2">2</button>
              <button type="button" class="timer-rep-btn" data-etapas="3">3</button>
              <button type="button" class="timer-rep-btn active" data-etapas="4">4</button>
            </div>
          </div>
          <div id="timer-notify-wrap" style="display: none; flex-direction: column; gap: 4px; margin-bottom: 8px;">
            <div class="timer-row-grp" id="timer-notify-row" style="margin-bottom: 0;">
              <span class="timer-grp-lbl">${isEn ? 'Notify' : 'Notificar'}</span>
              <select id="sel-timer-notify" style="flex: 1; max-width: 210px; padding: 5px 8px; border-radius: 6px; border: 1px solid var(--divider-color); background: var(--card-background-color, #fff); color: var(--primary-text-color); font-size: 12px; font-weight: bold;"></select>
            </div>
            <div style="font-size: 11px; color: var(--secondary-text-color); opacity: 0.85; line-height: 1.3;">
              ${isEn ? 'Select your phone (not your watch); your smartwatch will receive the alert automatically.' : 'Elige tu teléfono (no el reloj); el smartwatch recibirá el aviso automáticamente.'}
            </div>
          </div>
          <div class="timer-panel">
            <div class="timer-display" id="timer-display-val">30:00</div>
            <div class="timer-btns">
              <button type="button" class="btn-notas btn-guardar" id="btn-timer-start">▶ ${isEn ? 'START' : 'INICIAR'}</button>
              <button type="button" class="btn-notas btn-cancelar" id="btn-timer-reset">↺ ${isEn ? 'RESET' : 'REINICIAR'}</button>
            </div>
          </div>
          <div class="timer-alerta-banner" id="timer-alerta-banner">
            <span id="timer-alerta-msg"></span>
            <button type="button" class="btn-notas btn-guardar" id="btn-timer-ok" style="height: 28px; padding: 0 10px;">OK</button>
          </div>
        </div>
      `;
      this._registrarEventos();
      this._htmlInyectado = true;
    }

    const refHarinaEl = this.shadowRoot.getElementById('aux-harina-ref');
    if (refHarinaEl) {
      refHarinaEl.textContent = `${isEn ? 'Flour' : 'Harina'}: ${harinaTotalNum.toFixed(1)} g`;
    }

    const resGramosEl = this.shadowRoot.getElementById('val-aux-gramos');
    if (resGramosEl) {
      const pctNum = parseFloat(String(this._pctAuxiliar).replace(',', '.'));
      const gramosCalc = !isNaN(pctNum) && pctNum > 0 ? (harinaTotalNum * (pctNum / 100.0)) : 0.0;
      resGramosEl.textContent = `${gramosCalc.toFixed(1)} g`;
    }

    const listaTotales = this.shadowRoot.getElementById('lista-totales-dinamica');
    if (listaTotales) {
      let html = `
        <div class="ingrediente-row"><span class="ingrediente-nombre">${isEn ? 'TOTAL FLOUR' : 'TOTAL HARINA'} (${escapeHtml(totHarinaPct)}%)</span><span class="ingrediente-gramos">${escapeHtml(totHarinaG)} g</span></div>
        <div class="ingrediente-row"><span class="ingrediente-nombre">${isEn ? 'TOTAL WATER' : 'TOTAL AGUA'} (${escapeHtml(totAguaPct)}%)</span><span class="ingrediente-gramos">${escapeHtml(totAguaG)} g</span></div>
      `;

      if (tzTotal > 0) {
        html += `<div class="ingrediente-row"><span class="ingrediente-nombre">TOTAL TANG-ZHONG (${escapeHtml(tzPct)}%)</span><span class="ingrediente-gramos">${escapeHtml(tzTotal)} g</span></div>`;
      }

      if (pctPref > 0) {
        const totPrefPct = this._hass.states['sensor.pan_prefermento_total']?.state || '0';
        const grPrefReales = this._hass.states['sensor.pan_prefermento_total']?.attributes['gramos_totales_reales'] || 0;
        html += `<div class="ingrediente-row"><span class="ingrediente-nombre">TOTAL ${escapeHtml(tipoPref.toUpperCase())} (${escapeHtml(totPrefPct)}%)</span><span class="ingrediente-gramos">${escapeHtml(grPrefReales)} g</span></div>`;
      }

      listaTotales.innerHTML = html;
    }

    this._actualizarVistaTimer();
  }

  _registrarEventos() {
    const inpAux = this.shadowRoot.getElementById('input-aux-pct');
    inpAux.addEventListener('input', (e) => {
      this._pctAuxiliar = e.target.value;
      this.updateCard();
    });

    this.shadowRoot.getElementById('btn-clear-aux').addEventListener('click', () => {
      this._pctAuxiliar = '';
      if (inpAux) {
        inpAux.value = '';
        inpAux.focus();
      }
      this.updateCard();
    });

    const aplicarMinutosServidor = (nuevoMin) => {
      const clamped = Math.max(1, Math.min(240, Math.round(nuevoMin)));
      this._timerMinutos = clamped;
      this._srvRemAtSync = clamped * 60;
      this._localAtSync = Date.now();
      this._actualizarVistaTimer();
      this._hass.callService('porcentaje_panadero', 'configurar_timer', { minutos: clamped });
    };

    this.shadowRoot.querySelectorAll('.timer-preset-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (this._timerActivo) return;
        aplicarMinutosServidor(parseInt(btn.dataset.mins, 10) || 30);
      });
    });

    const bindTimerHold = (btn, delta) => {
      let tStart = null, iv = null, held = false;
      const stop = () => {
        clearTimeout(tStart);
        clearInterval(iv);
        if (held) {
          aplicarMinutosServidor(this._timerMinutos);
          held = false;
        }
      };
      const stepFn = () => {
        if (this._timerActivo) return;
        this._timerMinutos = Math.max(1, Math.min(240, this._timerMinutos + delta));
        this._srvRemAtSync = this._timerMinutos * 60;
        this._localAtSync = Date.now();
        this._actualizarVistaTimer();
      };
      btn.addEventListener('pointerdown', (e) => {
        if (e.button !== 0 && e.pointerType === 'mouse') return;
        if (this._timerActivo) return;
        held = false;
        tStart = setTimeout(() => { held = true; stepFn(); iv = setInterval(stepFn, 110); }, 350);
      });
      btn.addEventListener('pointerup', stop);
      btn.addEventListener('pointerleave', stop);
      btn.addEventListener('pointercancel', stop);
      btn.addEventListener('click', () => {
        if (!held && !this._timerActivo) aplicarMinutosServidor(this._timerMinutos + delta);
      });
    };

    bindTimerHold(this.shadowRoot.getElementById('btn-timer-minus'), -1);
    bindTimerHold(this.shadowRoot.getElementById('btn-timer-plus'), 1);

    this.shadowRoot.querySelectorAll('.timer-rep-btn').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (this._timerActivo) return;
        const reps = parseInt(btn.dataset.etapas, 10) || 1;
        this._timerTotalEtapas = reps;
        this._timerEtapaActual = 1;
        this._actualizarVistaTimer();
        this._hass.callService('porcentaje_panadero', 'configurar_timer', { total_etapas: reps });
      });
    });

    this.shadowRoot.getElementById('btn-timer-start').addEventListener('click', () => {
      this._ocultarAlertaTimer(false);
      if (this._timerActivo) {
        this._hass.callService('porcentaje_panadero', 'pausar_timer');
      } else {
        this._hass.callService('porcentaje_panadero', 'iniciar_timer');
      }
    });

    this.shadowRoot.getElementById('btn-timer-reset').addEventListener('click', () => {
      this._ocultarAlertaTimer(false);
      this._hass.callService('porcentaje_panadero', 'reiniciar_timer');
    });

    this.shadowRoot.getElementById('btn-timer-ok').addEventListener('click', () => {
      this._ocultarAlertaTimer(true);
    });

    this.shadowRoot.getElementById('sel-timer-notify').addEventListener('change', (e) => {
      this._hass.callService('porcentaje_panadero', 'configurar_timer', { destino_notify: e.target.value });
    });
  }

  _reproducirPitidoAlarma() {
    try {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return;
      const ctx = new AudioCtx();
      [0, 0.28, 0.56].forEach((offset) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = 880;
        gain.gain.setValueAtTime(0.25, ctx.currentTime + offset);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + offset + 0.22);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(ctx.currentTime + offset);
        osc.stop(ctx.currentTime + offset + 0.22);
      });
    } catch (e) {}
  }

  _mostrarAlertaTimer(texto) {
    const banner = this.shadowRoot?.getElementById('timer-alerta-banner');
    const msg = this.shadowRoot?.getElementById('timer-alerta-msg');
    if (banner && msg) {
      msg.textContent = texto;
      banner.style.display = 'flex';
    }
  }

  _ocultarAlertaTimer(notificarServidor = false) {
    const banner = this.shadowRoot?.getElementById('timer-alerta-banner');
    if (banner) banner.style.display = 'none';
    if (notificarServidor && this._hass) {
      this._hass.callService('porcentaje_panadero', 'configurar_timer', { limpiar_alerta: true });
    }
  }

  _parseRemainingSegs(remVal) {
    if (remVal === null || remVal === undefined) return null;
    const str = String(remVal).trim();
    const parts = str.split(':');
    if (parts.length === 3) {
      const h = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10);
      const s = parseFloat(parts[2]);
      if (!isNaN(h) && !isNaN(m) && !isNaN(s)) {
        return Math.ceil(h * 3600 + m * 60 + s);
      }
    }
    return null;
  }

  _sincronizarDesdeServidor() {
    const tEnt = this._hass?.states['timer.porcentaje_panadero'];
    if (!tEnt) return;
    const attrs = tEnt.attributes || {};

    this._timerActivo = tEnt.state === 'active';
    this._timerPausado = tEnt.state === 'paused';
    this._timerMinutos = Number(attrs.minutos) || 30;
    this._timerEtapaActual = Number(attrs.etapa_actual) || 1;
    this._timerTotalEtapas = Number(attrs.total_etapas) || 4;

    const srvRemSecs = attrs.remaining_secs !== undefined
      ? Number(attrs.remaining_secs)
      : (this._parseRemainingSegs(attrs.remaining) ?? (this._timerMinutos * 60));

    const claveEstado = `${tEnt.state}_${tEnt.last_updated}_${srvRemSecs}`;
    if (this._ultimaClaveTimer !== claveEstado) {
      const yaEstabaMontada = this._ultimaClaveTimer !== undefined;
      this._ultimaClaveTimer = claveEstado;
      this._srvRemAtSync = srvRemSecs;
      if (yaEstabaMontada) {
        this._localAtSync = Date.now();
      } else {
        const lastUpdMs = tEnt.last_updated ? new Date(tEnt.last_updated).getTime() : NaN;
        this._localAtSync = !isNaN(lastUpdMs) ? lastUpdMs : Date.now();
      }
    }

    if (this._timerActivo) {
      if (!this._timerInterval) {
        this._timerInterval = setInterval(() => this._actualizarVistaTimer(), 250);
      }
    } else if (this._timerInterval) {
      clearInterval(this._timerInterval);
      this._timerInterval = null;
    }

    const alerta = String(attrs.alerta_texto || '').trim();
    if (alerta) {
      if (alerta !== this._ultimaAlertaMostrada) {
        this._ultimaAlertaMostrada = alerta;
        this._reproducirPitidoAlarma();
        this._mostrarAlertaTimer(`🔔 ${alerta}`);
      }
    } else {
      this._ultimaAlertaMostrada = '';
      this._ocultarAlertaTimer(false);
    }
  }

  _actualizarVistaTimer() {
    this._sincronizarDesdeServidor();
    const isEn = (this._hass?.language || 'es').startsWith('en');
    const disp = this.shadowRoot?.getElementById('timer-display-val');
    const btnStart = this.shadowRoot?.getElementById('btn-timer-start');
    const btnReset = this.shadowRoot?.getElementById('btn-timer-reset');
    const etapaTxt = this.shadowRoot?.getElementById('timer-etapa-txt');
    if (!disp || !btnStart) return;

    let segsFloat = this._srvRemAtSync !== undefined ? this._srvRemAtSync : (this._timerMinutos * 60);
    if (this._timerActivo && this._localAtSync) {
      const transcurrido = (Date.now() - this._localAtSync) / 1000;
      segsFloat = Math.max(0, segsFloat - transcurrido);
    }
    const segs = Math.ceil(segsFloat);

    const mm = String(Math.floor(segs / 60)).padStart(2, '0');
    const ss = String(segs % 60).padStart(2, '0');
    disp.textContent = `${mm}:${ss}`;

    this.shadowRoot.querySelectorAll('.timer-preset-btn').forEach((b) => {
      b.classList.toggle('active', parseInt(b.dataset.mins, 10) === this._timerMinutos);
    });
    this.shadowRoot.querySelectorAll('.timer-rep-btn').forEach((b) => {
      b.classList.toggle('active', parseInt(b.dataset.etapas, 10) === this._timerTotalEtapas);
    });

    btnStart.textContent = this._timerActivo
      ? `⏸ ${isEn ? 'PAUSE' : 'PAUSAR'}`
      : `▶ ${isEn ? 'START' : 'INICIAR'}`;
    btnStart.style.backgroundColor = this._timerActivo ? '#ff9800' : 'var(--success-color, #4caf50)';

    if (btnReset) {
      btnReset.textContent = `↺ ${isEn ? 'RESET' : 'REINICIAR'}`;
    }

    if (etapaTxt) {
      etapaTxt.textContent = this._timerTotalEtapas > 1
        ? `${isEn ? 'STAGE' : 'ETAPA'} ${this._timerEtapaActual} / ${this._timerTotalEtapas}`
        : '';
    }

    const rowNotif = this.shadowRoot?.getElementById('timer-notify-wrap');
    const selNotif = this.shadowRoot?.getElementById('sel-timer-notify');
    const entObrador = this._hass?.states['sensor.receta_en_el_obrador'];
    const entTimer = this._hass?.states['timer.porcentaje_panadero'];
    const moviles = entObrador?.attributes?.moviles_notify || new Array();
    const destinoActual = entTimer?.attributes?.destino_notify || '';

    if (rowNotif && selNotif) {
      if (moviles.length > 0) {
        rowNotif.style.display = 'flex';
        const cacheKey = moviles.join(',');
        if (selNotif._cacheMoviles !== cacheKey) {
          selNotif.innerHTML = '';
          const optNone = document.createElement('option');
          optNone.value = '';
          optNone.textContent = isEn ? 'NONE (SCREEN ONLY)' : 'NINGUNO (SOLO PANTALLA)';
          selNotif.appendChild(optNone);
          moviles.forEach((m) => {
            const opt = document.createElement('option');
            opt.value = m;
            opt.textContent = m.replace(/^mobile_app_/, '').replace(/_/g, ' ').toUpperCase();
            selNotif.appendChild(opt);
          });
          selNotif._cacheMoviles = cacheKey;
        }
        if (this.shadowRoot.activeElement !== selNotif) {
          selNotif.value = destinoActual;
        }
      } else {
        rowNotif.style.display = 'none';
      }
    }
  }

  getCardSize() { return 8; }
  getGridOptions() { return { columns: 12, min_columns: 6 }; }
}
if (!customElements.get('porcentaje-panadero-info-card')) {
  customElements.define('porcentaje-panadero-info-card', PorcentajePanaderoInfoCard);
}



// PorcentajePanaderoControlPanelCard

class PorcentajePanaderoControlPanelCard extends HTMLElement {
  constructor() { 
    super(); 
    this.attachShadow({ mode: 'open' }); 
    this._htmlInyectado = false;
    this._notifGuardarArriba = ""; 
    this._notifActualizarAbajo = ""; 
    this._notifEliminarAbajo = ""; 
    this._notifAnadirHarina = ""; 
    this._notifEliminarHarina = ""; 
  }
  
  set hass(hass){ 
    this._hass = hass; 
    if (!this.content) this.initCard(); 
    this.updateCard(); 
  }
  
  setConfig(config){ 
    this.config = config;
  }
  
  initCard() {
    const style = document.createElement('style');
    style.textContent = `
      ha-card { padding: 16px; font-family: var(--paper-font-body1_-_font-family, inherit); border-radius: var(--ha-card-border-radius, 16px); }
      .sub-seccion { border-left: 3px solid #ff9800; padding-left: 10px; margin: 20px 0 12px 0; font-size: 14px; font-weight: bold; color: #ff9800; text-transform: uppercase; letter-spacing: 0.5px; }
      .sub-seccion:first-of-type { margin-top: 0; }
      .receta-activa-label { font-size: 13px; font-weight: bold; color: var(--primary-text-color); margin-top: 4px; text-transform: uppercase; display: block; letter-spacing: 0.5px; }
      .receta-vacia-label { font-size: 12px; font-weight: normal; color: var(--secondary-text-color); margin-top: 4px; text-transform: uppercase; display: block; letter-spacing: 0.5px; opacity: 0.85; }
	  .divider { height: 1px; background-color: var(--divider-color, rgba(0,0,0,0.1)); margin: 16px 0; width: 100%; }
      .fila-inline { display: flex; align-items: center; gap: 10px; margin-bottom: 14px; width: 100%; box-sizing: border-box; }
      .input-text-pan { flex: 1; height: 36px; padding: 0 11px; border-radius: 6px; border: 1px solid var(--divider-color, #ccc); background-color: var(--card-background-color, #fff); color: var(--primary-text-color); font-size: 14px; box-sizing: border-box; }
      .btn-guardar, .btn-eliminar, .btn-gestion-bloque button, .btn-ancho-pan { height: 36px; font-size: 12px; font-weight: bold; border: none; border-radius: 6px; cursor: pointer; color: white; white-space: nowrap; transition: all 0.2s ease; box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; gap: 6px; }
      .btn-guardar { background-color: var(--success-color, #4caf50); padding: 0 16px; }
      .btn-eliminar { background-color: var(--error-color, #db4437); padding: 0 16px; }
      .btn-ancho-pan { width: 100%; padding: 0 16px; }
      .btn-gestion-bloque { display: flex; gap: 10px; margin-bottom: 10px; }
      .btn-gestion-bloque button { flex: 1; }
      select { width: 100%; padding: 11px; border-radius: 6px; border: 1px solid var(--divider-color, #ccc); background-color: var(--card-background-color, #fff); color: var(--primary-text-color); font-size: 14px; font-weight: bold; margin-bottom: 12px; box-sizing: border-box; }
      .aviso-reset-box { display: none; margin-top: 8px; padding: 12px; border-radius: 8px; border: 1px solid var(--error-color, #db4437); background-color: rgba(219, 68, 55, 0.10); }
      .aviso-reset-titulo { font-size: 13px; font-weight: bold; color: var(--error-color, #db4437); margin-bottom: 6px; }
      .aviso-reset-texto { font-size: 12px; color: var(--primary-text-color); line-height: 1.4; margin-bottom: 12px; }
      .feedback-backup { display: none; margin-top: 8px; font-size: 12px; font-weight: bold; text-align: center; }
    `;

    const card = document.createElement('ha-card'); 
    this.content = document.createElement('div');
    card.appendChild(this.content); 
    this.shadowRoot.appendChild(style);
    this.shadowRoot.appendChild(card);
    this._cacheHarinas = "";
    this._cacheOpcionesFormulas = "";
    this._opcionesFormulasRellenadas = false;
  }

  updateCard() {
    if (!this._hass) return; 
    const lang = this._hass.language || 'es'; 
    const isEn = lang.startsWith('en');
    const activeEl = this.shadowRoot.activeElement;
    const valFormulaNueva = this._hass.states['text.nombre_nueva_formula']?.state || '';
    const valHarinaNueva = this._hass.states['text.nombre_nueva_harina']?.state || '';
    const selectorRetirarHarina = this._hass.states['select.porcentaje_panadero_pan_select_retirar_harina_del_inventario'];
    const harinaSeleccionadaRetirar = selectorRetirarHarina?.state || '';
    const opcionesRetirarHarina = selectorRetirarHarina?.attributes['options'] || new Array();

    const selectReceta = this._hass.states['select.formula_de_receta'];
    const opcionesRecetas = selectReceta?.attributes['options'] || new Array();
    
    let recetaActiva = this._hass.states['sensor.receta_en_el_obrador']?.state || '',
        recetaLimpia = recetaActiva.trim().toLowerCase();
        
    let esMetodoEmpirico = false;
    if (!recetaActiva || recetaLimpia === '---' || recetaLimpia === 'unknown' || recetaLimpia === 'none' || recetaLimpia === '' || recetaLimpia.includes('empírico') || recetaLimpia.includes('empirical')){
      recetaActiva = isEn ? 'NO FORMULA SELECTED' : 'NINGUNA FÓRMULA SELECCIONADA';
      esMetodoEmpirico = true;
    }

    if (this._htmlInyectado && !this.shadowRoot.getElementById('receta-actual-cargada')) {
      this._htmlInyectado = false;
    }

    if (!this._htmlInyectado){
      const titleYaml = this.config && this.config.title ? `<div style="font-size: 24px; font-weight: normal; color: var(--primary-text-color); margin-bottom: 16px; padding: 4px 0 12px 0;">${escapeHtml(this.config.title)}</div>` : '';
      
      this.content.innerHTML = `
        ${titleYaml}
        <div class="sub-seccion">${isEn ? 'ADD FORMULA' : 'AÑADIR FÓRMULA'}</div>
        <div class="fila-inline"><input type="text" class="input-text-pan" id="input-formula-nueva" placeholder="${isEn ? 'Formula name...' : 'Nombre de la fórmula...'}" value="${escapeHtml(valFormulaNueva)}"><button class="btn-guardar" id="btn-guardar-formula-nueva"> 💾 ${isEn ? 'SAVE' : 'GUARDAR'}</button></div>
        <div class="divider"></div>

        <div class="sub-seccion">
          <div>${isEn ? 'CURRENT FORMULA MANAGEMENT' : 'GESTIÓN DE FÓRMULA SELECCIONADA'}</div>
          <span id="receta-actual-cargada" class="receta-vacia-label">---</span>
        </div>
        <select id="select-formula-panel"></select>
        <div class="btn-gestion-bloque">
          <button style="background-color: #2196f3;" id="btn-actualizar-formula"> 💾 ${isEn ? 'UPDATE' : 'ACTUALIZAR'}</button>
          <button style="background-color: var(--error-color, #db4437);" id="btn-eliminar-formula"> ❌ ${isEn ? 'DELETE' : 'ELIMINAR'}</button>
        </div>
        <div class="divider"></div>

        <div class="sub-seccion">${isEn ? 'EXPORT SELECTED FORMULA TO PDF' : 'EXPORTAR FÓRMULA SELECCIONADA EN PDF'}</div>
        <button class="btn-ancho-pan" style="background-color: #ef6c00;" id="btn-descargar-pdf">📄 ${isEn ? 'DOWNLOAD (PDF)' : 'DESCARGAR (PDF)'}</button>
        <div id="feedback-pdf-panel" class="feedback-backup"></div>
        <div class="divider"></div>

        <div class="sub-seccion">${isEn ? 'BACKUP (JSON)' : 'COPIA DE SEGURIDAD (JSON)'}</div>
        <div class="btn-gestion-bloque">
          <button style="background-color: #607d8b;" id="btn-exportar-json">📤 ${isEn ? 'EXPORT FORMULA' : 'EXPORTAR FÓRMULA'}</button>
          <button style="background-color: #5c6bc0;" id="btn-exportar-todas-json">📦 ${isEn ? 'EXPORT ALL' : 'EXPORTAR TODAS'}</button>
        </div>
        <button class="btn-ancho-pan" style="background-color: #00897b;" id="btn-importar-json">📥 ${isEn ? 'IMPORT FORMULA/S (.JSON)' : 'IMPORTAR FÓRMULA/S (.JSON)'}</button>
        <input type="file" id="input-importar-json" accept=".json,application/json" style="display:none;" />
        <div id="feedback-backup-panel" class="feedback-backup"></div>
        <div class="divider"></div>

        <div class="sub-seccion">${isEn ? 'REGISTER FLOUR IN DATABASE' : 'REGISTRAR HARINA EN LA BASE DE DATOS'}</div>
        <div class="fila-inline"><input type="text" class="input-text-pan" id="input-harina-nueva" placeholder="${isEn ? 'Brand / Type...' : 'Marca / Tipo de harina...'}" value="${escapeHtml(valHarinaNueva)}"><button class="btn-guardar" id="btn-anadir-harina"> 💾 ${isEn ? 'SAVE' : 'GUARDAR'}</button></div>
        <div class="divider"></div>

        <div class="sub-seccion">${isEn ? 'DELETE FLOUR FROM DATABASE' : 'ELIMINAR HARINA DE LA BASE DE DATOS'}</div>
        <select id="select-retirar-harina"></select>
        <button class="btn-eliminar" style="width: 100%; margin-top: 4px;" id="btn-eliminar-harina-inv">❌ ${isEn ? 'DELETE SELECTED' : 'ELIMINAR HARINA SELECCIONADA'}</button>
        <div class="divider"></div>

        <div class="sub-seccion">${isEn ? 'FORMULA DATABASE RESET' : 'RESTAURAR BASE DE DATOS DE FÓRMULAS'}</div>
        <button class="btn-ancho-pan" style="background-color: #455a64;" id="btn-reset-db-pedir">🔄 ${isEn ? 'RESTORE FACTORY FORMULAS' : 'RESTAURAR FÓRMULAS DE FÁBRICA'}</button>
        <div id="caja-confirmar-reset-db" class="aviso-reset-box">
          <div class="aviso-reset-titulo">${isEn ? '⚠️ WARNING: THIS ACTION CANNOT BE UNDONE' : '⚠️ ATENCIÓN: ESTA ACCIÓN NO SE PUEDE DESHACER'}</div>
          <div class="aviso-reset-texto">${isEn ? 'All your custom recipes and modified notes will be permanently deleted, and the original factory formulas will be reloaded.' : 'Se borrarán permanentemente todas tus recetas personalizadas y notas modificadas, cargando de nuevo las fórmulas originales de fábrica.'}</div>
          <div class="btn-gestion-bloque" style="margin-bottom: 0;">
            <button style="background-color: #607d8b;" id="btn-reset-db-cancelar">${isEn ? 'CANCEL' : 'CANCELAR'}</button>
            <button style="background-color: #d32f2f;" id="btn-reset-db-confirmar">${isEn ? 'YES, RESTORE FACTORY' : 'SÍ, RESTAURAR FÁBRICA'}</button>
          </div>
        </div>
      `;
      this.registrarEventosPanelGral(); 
      this._htmlInyectado = true;
    }

    const selFormulaPanel = this.shadowRoot.getElementById('select-formula-panel');
    if (selFormulaPanel) {
      const opcionesString = opcionesRecetas.join(',');
      if (!this._opcionesFormulasRellenadas || this._cacheOpcionesFormulas !== opcionesString) {
        selFormulaPanel.innerHTML = '';

        const placeholderOpt = document.createElement('option');
        placeholderOpt.value = '';
        placeholderOpt.textContent = '';
        placeholderOpt.hidden = true;
        placeholderOpt.disabled = true;
        placeholderOpt.selected = true;
        selFormulaPanel.appendChild(placeholderOpt);

        opcionesRecetas.forEach(opt => {
          if (opt === '---' || opt === '') return;
          const option = document.createElement('option');
          option.value = opt;
          option.textContent = opt.toUpperCase();
          selFormulaPanel.appendChild(option);
        });
        this._opcionesFormulasRellenadas = true;
        this._cacheOpcionesFormulas = opcionesString;
      }
      if (activeEl !== selFormulaPanel) {
        selFormulaPanel.value = '';
      }
    }

    const labelReceta = this.shadowRoot.getElementById('receta-actual-cargada');
    if (labelReceta) {
      labelReceta.textContent = recetaActiva;
      labelReceta.className = esMetodoEmpirico ? 'receta-vacia-label' : 'receta-activa-label';
    }

    const btnGuardarArriba = this.shadowRoot.getElementById('btn-guardar-formula-nueva');
    if (btnGuardarArriba) {
      if (this._notifGuardarArriba === "exito") {
        btnGuardarArriba.textContent = isEn ? "¡SAVED!" : "¡GUARDADA!";
        btnGuardarArriba.style.backgroundColor = "#2e7d32"; 
        btnGuardarArriba.disabled = true;
        const cuadroFormulaDefinitivo = this.shadowRoot.getElementById('input-formula-nueva');
        if (cuadroFormulaDefinitivo) cuadroFormulaDefinitivo.value = '';
      } else {
        btnGuardarArriba.textContent = ` 💾 ${isEn ? 'SAVE' : 'GUARDAR'}`;
        btnGuardarArriba.style.backgroundColor = "var(--success-color, #4caf50)";
        btnGuardarArriba.disabled = false;
        const inputFormulaNueva = this.shadowRoot.getElementById('input-formula-nueva');
        if (inputFormulaNueva && this.shadowRoot.activeElement !== inputFormulaNueva) {
          inputFormulaNueva.value = (valFormulaNueva === 'unknown' || valFormulaNueva === 'unavailable' || valFormulaNueva === '') ? '' : valFormulaNueva;
        }
      }
    }

    const btnActAbajo = this.shadowRoot.getElementById('btn-actualizar-formula');
    if (btnActAbajo) {
      if (this._notifActualizarAbajo === "exito") {
        btnActAbajo.textContent = isEn ? "¡UPDATED!" : "¡ACTUALIZADA!";
        btnActAbajo.style.backgroundColor = "var(--success-color, #4caf50)";
        btnActAbajo.disabled = true;
      } else {
        btnActAbajo.textContent = ` 💾 ${isEn ? 'UPDATE' : 'ACTUALIZAR'}`;
        btnActAbajo.style.backgroundColor = "#2196f3";
        btnActAbajo.disabled = false;
      }
    }

    const btnElimAbajo = this.shadowRoot.getElementById('btn-eliminar-formula');
    if (btnElimAbajo) {
      if (this._notifEliminarAbajo === "exito") {
        btnElimAbajo.textContent = isEn ? "¡DELETED!" : "¡ELIMINADA!";
        btnElimAbajo.style.backgroundColor = "#ff9800"; 
        btnElimAbajo.disabled = true;
      } else {
        btnElimAbajo.textContent = ` ❌ ${isEn ? 'DELETE' : 'ELIMINAR'}`;
        btnElimAbajo.style.backgroundColor = "var(--error-color, #db4437)";
        btnElimAbajo.disabled = false;
      }
    }

    const btnRegHarina = this.shadowRoot.getElementById('btn-anadir-harina');
    if (btnRegHarina) {
      if (this._notifAnadirHarina === "exito") {
        btnRegHarina.textContent = isEn ? "¡ADDED!" : "¡AÑADIDA!";
        btnRegHarina.style.backgroundColor = "#2e7d32";
        btnRegHarina.disabled = true;
        const cuadroTextoDefinitivo = this.shadowRoot.getElementById('input-harina-nueva');
        if (cuadroTextoDefinitivo) cuadroTextoDefinitivo.value = '';
      } else {
        btnRegHarina.textContent = ` 💾 ${isEn ? 'SAVE' : 'GUARDAR'}`;
        btnRegHarina.style.backgroundColor = "var(--success-color, #4caf50)";
        btnRegHarina.disabled = false;
      }
    }

    const btnDelHarina = this.shadowRoot.getElementById('btn-eliminar-harina-inv');
    if (btnDelHarina) {
      if (this._notifEliminarHarina === "exito") {
        btnDelHarina.textContent = isEn ? "¡DELETED!" : "¡ELIMINADA!";
        btnDelHarina.style.backgroundColor = "#ff9800";
        btnDelHarina.disabled = true;
      } else {
        btnDelHarina.textContent = `❌ ${isEn ? 'DELETE SELECTED' : 'ELIMINAR HARINA SELECCIONADA'}`;
        btnDelHarina.style.backgroundColor = "var(--error-color, #db4437)";
        btnDelHarina.disabled = false;
      }
    }
    
    const selRetHar = this.shadowRoot.getElementById('select-retirar-harina');
    if (selRetHar) {
      const stringOpcionesHarinas = opcionesRetirarHarina.join(',');
      if (this._cacheHarinas !== stringOpcionesHarinas || selRetHar.innerHTML === '') {
        selRetHar.innerHTML = ''; 
        opcionesRetirarHarina.forEach(opt => {
          if (opt === '---' || opt === '' || opt.toLowerCase().includes('select')) return;
          const option = document.createElement('option');
          option.value = opt;
          option.textContent = opt;
          if (opt === harinaSeleccionadaRetirar) option.selected = true;
          selRetHar.appendChild(option);
        });
        this._cacheHarinas = stringOpcionesHarinas; 
      }
      if (selRetHar !== activeEl) selRetHar.value = harinaSeleccionadaRetirar;
    }
  }

  mostrarFeedbackBackup(msg, esError = false) {
    const fb = this.shadowRoot.getElementById('feedback-backup-panel');
    if (!fb) return;
    fb.textContent = msg;
    fb.style.color = esError ? 'var(--error-color, #db4437)' : 'var(--success-color, #4caf50)';
    fb.style.display = 'block';
    clearTimeout(this._timerFeedbackBackup);
    this._timerFeedbackBackup = setTimeout(() => { fb.style.display = 'none'; }, 4000);
  }

  registrarEventosPanelGral() {
    this.shadowRoot.getElementById('select-formula-panel').addEventListener('change', (e) => {
      const elegida = e.target.value;
      if (!elegida) return;
      this._hass.callService('select', 'select_option', { entity_id: 'select.formula_de_receta', option: elegida });
      e.target.value = '';
    });

    this.shadowRoot.getElementById('input-formula-nueva').addEventListener('change',(e) => { this._hass.callService('text', 'set_value',{ entity_id: 'text.nombre_nueva_formula', value: e.target.value }); });
    this.shadowRoot.getElementById('input-harina-nueva').addEventListener('change',(e) => { this._hass.callService('text', 'set_value',{ entity_id: 'text.nombre_nueva_harina', value: e.target.value }); });
    this.shadowRoot.getElementById('select-retirar-harina').addEventListener('change',(e) => { this._hass.callService('select', 'select_option',{ entity_id: 'select.porcentaje_panadero_pan_select_retirar_harina_del_inventario', option: e.target.value }); });
    
    this.shadowRoot.getElementById('btn-guardar-formula-nueva').addEventListener('click', () => { 
      this._hass.callService('porcentaje_panadero', 'guardar_formula'); 
      const cuadroFormula = this.shadowRoot.getElementById('input-formula-nueva');
      if (cuadroFormula) cuadroFormula.value = '';
      this._notifGuardarArriba = "exito"; this.updateCard();
      setTimeout(() => { this._notifGuardarArriba = ""; this.updateCard(); }, 3000);
    });
    
    this.shadowRoot.getElementById('btn-actualizar-formula').addEventListener('click', () => { 
      this._hass.callService('porcentaje_panadero', 'confirmar_sobreescritura'); 
      this._notifActualizarAbajo = "exito"; this.updateCard();
      setTimeout(() => { this._notifActualizarAbajo = ""; this.updateCard(); }, 3000);
    });
    
    this.shadowRoot.getElementById('btn-eliminar-formula').addEventListener('click', () => { 
      this._hass.callService('porcentaje_panadero', 'confirmar_eliminacion'); 
      this._notifEliminarAbajo = "exito"; this.updateCard();
      setTimeout(() => { this._notifEliminarAbajo = ""; this.updateCard(); }, 3000);
    });
    
    this.shadowRoot.getElementById('btn-anadir-harina').addEventListener('click', () => { 
      this._hass.callService('porcentaje_panadero', 'anadir_harina'); 
      const inputHarina = this.shadowRoot.getElementById('input-harina-nueva');
      if (inputHarina) inputHarina.value = '';
      this._notifAnadirHarina = "exito"; this.updateCard();
      setTimeout(() => { this._notifAnadirHarina = ""; this.updateCard(); }, 3000);
    });
    
    this.shadowRoot.getElementById('btn-eliminar-harina-inv').addEventListener('click', () => { 
      this._hass.callService('porcentaje_panadero', 'eliminar_harina'); 
      this._notifEliminarHarina = "exito"; this.updateCard();
      setTimeout(() => { this._notifEliminarHarina = ""; this.updateCard(); }, 3000);
    });

    const descargarJsonArchivo = (payload, nombreDefecto) => {
      const nombreBase = (nombreDefecto || 'formula_panadera')
        .toLowerCase()
        .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'formula_panadera';
      const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${nombreBase}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    };

    this.shadowRoot.getElementById('btn-exportar-json').addEventListener('click', async () => {
      const isEn = (this._hass?.language || 'es').startsWith('en');
      try {
        const selReceta = this._hass.states['select.formula_de_receta']?.state || '';
        const resp = await this._hass.callWS({
          type: 'call_service',
          domain: 'porcentaje_panadero',
          service: 'exportar_formula',
          service_data: (selReceta && selReceta !== '---') ? { nombre: selReceta } : {},
          return_response: true
        });
        const payload = resp?.response || resp;
        descargarJsonArchivo(payload, payload?.nombre || 'formula_panadera');
        this.mostrarFeedbackBackup(isEn ? 'Formula exported as JSON.' : 'Fórmula exportada en JSON.');
      } catch (err) {
        this.mostrarFeedbackBackup(String(err?.message || err), true);
      }
    });

    this.shadowRoot.getElementById('btn-exportar-todas-json').addEventListener('click', async () => {
      const isEn = (this._hass?.language || 'es').startsWith('en');
      try {
        const resp = await this._hass.callWS({
          type: 'call_service',
          domain: 'porcentaje_panadero',
          service: 'exportar_formula',
          service_data: { nombre: '__TODAS__' },
          return_response: true
        });
        const payload = resp?.response || resp;
        const fecha = new Date().toISOString().slice(0, 10);
        descargarJsonArchivo(payload, `backup_formulas_panadero_${fecha}`);
        this.mostrarFeedbackBackup(isEn ? 'All formulas exported as JSON.' : 'Todas las fórmulas exportadas en JSON.');
      } catch (err) {
        this.mostrarFeedbackBackup(String(err?.message || err), true);
      }
    });

    const inputImportar = this.shadowRoot.getElementById('input-importar-json');
    this.shadowRoot.getElementById('btn-importar-json').addEventListener('click', () => {
      inputImportar.value = '';
      inputImportar.click();
    });

    inputImportar.addEventListener('change', (e) => {
      const isEn = (this._hass?.language || 'es').startsWith('en');
      const file = e.target.files?.[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = async (ev) => {
        try {
          const parsed = JSON.parse(String(ev.target?.result || ''));
          if (parsed?.formulas && typeof parsed.formulas === 'object') {
            await this._hass.callService('porcentaje_panadero', 'importar_formula', {
              nombre: 'backup_completo',
              datos: parsed
            });
            this.mostrarFeedbackBackup(isEn ? 'Formulas backup imported successfully.' : 'Copia de seguridad de fórmulas importada.');
            return;
          }
          const nombre = parsed?.nombre || file.name.replace(/\.json$/i, '');
          const datos = (parsed?.datos && typeof parsed.datos === 'object') ? parsed.datos : parsed;
          if (!datos || typeof datos !== 'object' || datos.agua_hidratacion === undefined) {
            this.mostrarFeedbackBackup(isEn ? 'Invalid JSON file for Baker Percentage.' : 'El archivo JSON no es válido para Porcentaje Panadero.', true);
            return;
          }
          await this._hass.callService('porcentaje_panadero', 'importar_formula', {
            nombre: String(nombre),
            datos: datos
          });
          this.mostrarFeedbackBackup(isEn ? 'Formula imported and loaded.' : 'Fórmula importada y cargada.');
        } catch (err) {
          this.mostrarFeedbackBackup(isEn ? 'Invalid JSON file for Baker Percentage.' : 'El archivo JSON no es válido para Porcentaje Panadero.', true);
        }
      };
      reader.readAsText(file);
    });

    this.shadowRoot.getElementById('btn-descargar-pdf').addEventListener('click', () => {
      const isEn = (this._hass?.language || 'es').startsWith('en');
      this.descargarFichaPdf();
      const fbPdf = this.shadowRoot.getElementById('feedback-pdf-panel');
      if (fbPdf) {
        fbPdf.textContent = isEn ? 'PDF recipe sheet downloaded.' : 'Ficha técnica PDF descargada.';
        fbPdf.style.color = 'var(--success-color, #4caf50)';
        fbPdf.style.display = 'block';
        setTimeout(() => { fbPdf.style.display = 'none'; }, 3500);
      }
    });

    const btnPedirReset = this.shadowRoot.getElementById('btn-reset-db-pedir');
    const cajaConfirmarReset = this.shadowRoot.getElementById('caja-confirmar-reset-db');
    btnPedirReset.addEventListener('click', () => {
      btnPedirReset.style.display = 'none';
      cajaConfirmarReset.style.display = 'block';
    });
    this.shadowRoot.getElementById('btn-reset-db-cancelar').addEventListener('click', () => {
      cajaConfirmarReset.style.display = 'none';
      btnPedirReset.style.display = 'inline-flex';
    });
    this.shadowRoot.getElementById('btn-reset-db-confirmar').addEventListener('click', async () => {
      const isEn = (this._hass?.language || 'es').startsWith('en');
      cajaConfirmarReset.style.display = 'none';
      btnPedirReset.style.display = 'inline-flex';
      this.mostrarFeedbackBackup(isEn ? 'Restoring factory catalog...' : 'Restaurando catálogo de fábrica...');
      await this._hass.callService('porcentaje_panadero', 'restaurar_formulas_fabrica', {});
    });

    if (!this._escuchaHarinasRegistrada && this._hass && this._hass.connection) {
      this._hass.connection.subscribeEvents(() => {
        this._cacheHarinas = "";
        this.updateCard();
      }, "porcentaje_panadero_harinas_actualizadas");
      this._escuchaHarinasRegistrada = true;
    }

    if (!this._escuchaRecetasRegistrada && this._hass && this._hass.connection) {
      this._hass.connection.subscribeEvents(() => {
        this._cacheOpcionesFormulas = "";
        this._opcionesFormulasRellenadas = false;
        this.updateCard();
      }, "porcentaje_panadero_recetas_actualizadas");
      this._escuchaRecetasRegistrada = true;
    }
  }

  descargarFichaPdf() {
    const s = this._hass.states;
    const isEn = (this._hass?.language || 'es').startsWith('en');
    const sensorFormula = s['sensor.receta_en_el_obrador'];
    const recetaRaw = sensorFormula?.state || '---';
    const recetaLimpia = recetaRaw.trim().toLowerCase();
    const titulo = (recetaRaw && recetaLimpia !== '---' && recetaLimpia !== 'unknown' && !recetaLimpia.includes('empírico') && !recetaLimpia.includes('empirical'))
      ? recetaRaw
      : (isEn ? 'CUSTOM BAKER FORMULA' : 'FÓRMULA PANADERA PERSONALIZADA');

    const getVal = (id, def = 0) => parseFloat(s[id]?.state ?? def) || 0;
    const getStr = (id, def = '') => String(s[id]?.state ?? def);

    const masaObjetivo = getVal('number.masa_final_objetivo', 1000).toFixed(0);
    const hidrReal = getStr('sensor.porcentaje_hidratacion_total_real', getStr('number.agua_hidratacion', '0'));
    const notas = String(sensorFormula?.attributes?.notas ?? '').trim();

    const lineas = new Array();
    lineas.push({ text: 'PORCENTAJE PANADERO - HOME ASSISTANT', size: 10, bold: true });
    lineas.push({ text: titulo.toUpperCase(), size: 17, bold: true });
    lineas.push({ text: '--------------------------------------------------------------------------------', size: 10, bold: false });
    lineas.push({
      text: `${isEn ? 'HYDRATION' : 'HIDRATACIÓN'}: ${hidrReal}%`,
      size: 11,
      bold: true
    });
    lineas.push({ text: ' ', size: 8, bold: false });

    const tzTotal = getVal('sensor.tang_zhong_total');
    if (tzTotal > 0) {
      const pctTZ = getVal('number.tang_zhong');
      const tzHarina = parseFloat(s['sensor.tang_zhong_total']?.attributes?.harina_g || 0);
      const tzLiquido = parseFloat(s['sensor.tang_zhong_total']?.attributes?.liquido_total_g || 0);
      const tzLeche = parseFloat(s['sensor.tang_zhong_total']?.attributes?.leche_utilizada_g || 0);
      const tzAguaAsis = parseFloat(s['sensor.tang_zhong_total']?.attributes?.agua_asistencia_g || 0);
      const tzBase = String(s['sensor.tang_zhong_total']?.attributes?.base_solicitada || 'agua').toUpperCase();
      const esMixto = (tzBase === 'LECHE' && tzLeche > 0 && tzAguaAsis > 0);

      lineas.push({ text: `${isEn ? 'TANG-ZHONG PREPARATION' : 'PREPARACION TANG-ZHONG'} (${pctTZ}%)`, size: 12, bold: true });
      lineas.push({ text: `  - ${isEn ? 'Flour to scald' : 'Harina a escaldar'}: ${tzHarina} g`, size: 10, bold: false });
      if (esMixto) {
        lineas.push({ text: `  - ${isEn ? 'Milk (available)' : 'Leche (disponible)'}: ${tzLeche} g`, size: 10, bold: false });
        lineas.push({ text: `  - ${isEn ? 'Water (assistance)' : 'Agua (asistencia)'}: ${tzAguaAsis} g`, size: 10, bold: false });
      } else {
        lineas.push({ text: `  - ${tzBase} (1:5): ${tzLiquido} g`, size: 10, bold: false });
      }
      lineas.push({ text: ' ', size: 6, bold: false });
    }

    const pctPref = getVal('number.prefermento');
    if (pctPref > 0) {
      const tPref = getStr('select.tipo_de_prefermento', 'Poolish').toUpperCase();
      const hPref = getVal('sensor.pan_harina_prefermento');
      const aPref = getVal('sensor.pan_agua_prefermento');
      const lPref = getVal('sensor.pan_levadura_prefermento');
      const inoculo = getVal('sensor.pan_inoculo_masa_madre');
      const pctHP = getStr('sensor.harina_prefermentada', '0');
      const pctAP = getStr('sensor.hidratacion_del_prefermento', '100');

      const selHPref = getStr('select.harina_para_prefermento', 'harina 1').toLowerCase();
      let nomHPref = getStr('select.harina_principal_1', 'HARINA 1');
      if (selHPref.includes('2')) nomHPref = getStr('select.harina_secundaria_2', 'HARINA 2');
      else if (selHPref.includes('3')) nomHPref = getStr('select.harina_secundaria_3', 'HARINA 3');

      lineas.push({ text: `${isEn ? 'PREFERMENT' : 'PREFERMENTO'}: ${tPref} (${pctPref}%)`, size: 12, bold: true });
      if (tPref === 'MASA MADRE') {
        const pctI = getStr('sensor.porcentaje_inoculo_receta', '33.3');
        lineas.push({ text: `  - ${isEn ? 'Sourdough Inoculum' : 'Inoculo Masa Madre'} (${pctI}%): ${inoculo} g`, size: 10, bold: false });
      } else {
        const tL = getStr('button.alternar_fresca_seca', 'fresca').toUpperCase();
        const pL = getStr('number.levadura_prefermento', '0');
        lineas.push({ text: `  - ${isEn ? `${tL} Yeast` : `Levadura ${tL}`} (${pL}%): ${lPref} g`, size: 10, bold: false });
      }
      lineas.push({ text: `  - ${nomHPref.toUpperCase()} (${pctHP}%): ${hPref} g`, size: 10, bold: false });
      lineas.push({ text: `  - ${isEn ? 'Water' : 'Agua'} (${pctAP}%): ${aPref} g`, size: 10, bold: false });
      lineas.push({ text: ' ', size: 6, bold: false });
    }

    lineas.push({ text: isEn ? 'FINAL KNEADING INGREDIENTS' : 'INGREDIENTES AMASADO FINAL', size: 12, bold: true });
    const h1 = getVal('sensor.pan_harina_1_neta');
    const h2 = getVal('sensor.pan_harina_2_neta');
    const h3 = getVal('sensor.pan_harina_3_neta');
    const agua = getVal('sensor.pan_agua_neta');
    const sal = getVal('sensor.pan_sal_neta');
    const leva = getVal('sensor.pan_levadura_neta');

    const pH1 = getStr('sensor.porcentaje_neto_harina_1', '0');
    const pH2 = getStr('sensor.porcentaje_neto_harina_2', '0');
    const pH3 = getStr('sensor.porcentaje_neto_harina_3', '0');
    const pA = getStr('sensor.porcentaje_hidratacion_final', '0');
    const pS = getStr('number.sal', '2');
    const pL = getStr('number.levadura', '0');

    const mH1 = getStr('select.harina_principal_1', isEn ? 'FLOUR 1' : 'HARINA 1').toUpperCase();
    const mH2 = getStr('select.harina_secundaria_2', isEn ? 'FLOUR 2' : 'HARINA 2').toUpperCase();
    const mH3 = getStr('select.harina_secundaria_3', isEn ? 'FLOUR 3' : 'HARINA 3').toUpperCase();
    const tLeva = getStr('button.alternar_fresca_seca', 'fresca').toUpperCase();

    if (h1 > 0) lineas.push({ text: `  - ${mH1} (${pH1}%): ${h1} g`, size: 10, bold: false });
    if (h2 > 0) lineas.push({ text: `  - ${mH2} (${pH2}%): ${h2} g`, size: 10, bold: false });
    if (h3 > 0) lineas.push({ text: `  - ${mH3} (${pH3}%): ${h3} g`, size: 10, bold: false });
    if (agua > 0) lineas.push({ text: `  - ${isEn ? 'WATER' : 'AGUA'} (${pA}%): ${agua} g`, size: 10, bold: false });
    if (sal > 0) lineas.push({ text: `  - ${isEn ? 'SALT' : 'SAL'} (${pS}%): ${sal} g`, size: 10, bold: false });
    if (leva > 0 || parseFloat(pL) > 0) {
      lineas.push({ text: `  - ${isEn ? `${tLeva} YEAST` : `LEVADURA ${tLeva}`} (${pL}%): ${leva} g`, size: 10, bold: false });
    }

    if (pctPref > 0) {
      const tPrefReal = getStr('select.tipo_de_prefermento', 'POOLISH').toUpperCase();
      const totPrefPct = getStr('sensor.pan_prefermento_total', '0');
      const grPrefReales = parseFloat(s['sensor.pan_prefermento_total']?.attributes?.gramos_totales_reales || 0);
      if (grPrefReales > 0) {
        lineas.push({ text: `  - ${tPrefReal} (${totPrefPct}%): ${grPrefReales} g`, size: 10, bold: false });
      }
    }
    if (tzTotal > 0) {
      const pctTZMando = getStr('number.tang_zhong', '0');
      lineas.push({ text: `  - TANG-ZHONG (${pctTZMando}%): ${tzTotal} g`, size: 10, bold: false });
    }

    const extras = new Array(
      new Array(isEn ? 'MALT' : 'MALTA', getStr('number.malta', '0'), getVal('sensor.pan_malta')),
      new Array(isEn ? 'SUGAR' : 'AZUCAR', getStr('number.azucar', '0'), getVal('sensor.pan_azucar')),
      new Array(isEn ? 'BUTTER' : 'MANTEQUILLA', getStr('number.mantequilla', '0'), getVal('sensor.pan_mantequilla')),
      new Array(isEn ? 'EVOO' : 'AOVE', getStr('number.aove', '0'), getVal('sensor.pan_aove')),
      new Array(isEn ? 'MILK' : 'LECHE', getStr('number.leche_liquida', '0'), getVal('sensor.pan_leche')),
      new Array(isEn ? 'MILK POWDER 26%' : 'LECHE EN POLVO 26%', getStr('number.leche_en_polvo', '0'), getVal('sensor.pan_leche_polvo')),
      new Array(isEn ? 'EGG' : 'HUEVO', getStr('number.huevo', '0'), getVal('sensor.pan_huevo'))
    );
    extras.forEach((par) => {
      if (par[2] > 0) lineas.push({ text: `  - ${par[0]} (${par[1]}%): ${par[2]} g`, size: 10, bold: false });
    });

    const pSrvPdf = sensorFormula?.attributes?.piezas_estado;
    lineas.push({ text: ' ', size: 6, bold: false });
    lineas.push({ text: `${isEn ? 'CONSOLIDATED TOTAL WEIGHT' : 'PESO NETO TOTAL DE LA MASA'}: ${masaObjetivo} g`, size: 11, bold: true });
    if (pSrvPdf?.modo_piezas) {
      const nP = Number(pSrvPdf.num_piezas) || 1;
      const wP = Number(pSrvPdf.peso_pieza) || 1000;
      lineas.push({ text: `${isEn ? 'PIECES / UNIT WEIGHT' : 'PIEZAS / PESO UNIDAD'}: ${nP} x ${wP} g`, size: 10, bold: true });
    }

    if (notas !== '' && notas !== 'unknown' && notas !== 'unavailable') {
      lineas.push({ text: ' ', size: 10, bold: false });
      lineas.push({ text: '--------------------------------------------------------------------------------', size: 10, bold: false });
      lineas.push({ text: isEn ? 'PREPARATION NOTES' : 'NOTAS DE ELABORACION', size: 12, bold: true });
      lineas.push({ text: ' ', size: 4, bold: false });

      notas.split(/\r?\n/).forEach((parrafo) => {
        const trim = parrafo.trim();
        if (!trim) {
          lineas.push({ text: ' ', size: 6, bold: false });
          return;
        }
        const esSubtitulo = trim.startsWith('#');
        const textoLimpio = trim.replace(/^#+\s*/, '').replace(/\*\*(.+?)\*\*/g, '$1');
        const palabras = textoLimpio.split(/\s+/);
        let actual = '';
        palabras.forEach((pal) => {
          if ((actual + ' ' + pal).trim().length > 86) {
            lineas.push({ text: actual.trim(), size: esSubtitulo ? 11 : 10, bold: esSubtitulo });
            actual = pal;
          } else {
            actual = (actual + ' ' + pal).trim();
          }
        });
        if (actual) lineas.push({ text: actual, size: esSubtitulo ? 11 : 10, bold: esSubtitulo });
      });
    }

    const toWinAnsiHex = (str) => {
      const map = {
        '€': 0x80, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97,
        'á': 0xe1, 'é': 0xe9, 'í': 0xed, 'ó': 0xf3, 'ú': 0xfa,
        'Á': 0xc1, 'É': 0xc9, 'Í': 0xcd, 'Ó': 0xd3, 'Ú': 0xda,
        'ñ': 0xf1, 'Ñ': 0xd1, 'ü': 0xfc, 'Ü': 0xdc, '¿': 0xbf, '¡': 0xa1, 'º': 0xba, 'ª': 0xaa, '°': 0xb0
      };

	  let hex = '';
      for (let i = 0; i < str.length; i++) {
        const ch = str[i];
        const code = map[ch] !== undefined ? map[ch] : (ch.charCodeAt(0) < 256 ? ch.charCodeAt(0) : 0x3f);
        hex += code.toString(16).padStart(2, '0');
      }
      return `<${hex}>`;
    };

    const paginas = new Array();
    paginas.push(new Array());
    let y = 785;
    lineas.forEach((ln) => {
      const salto = ln.size + 6;
      if (y - salto < 50) {
        paginas.push(new Array());
        y = 785;
      }
      paginas[paginas.length - 1].push({ ...ln, y });
      y -= salto;
    });

    const objs = new Array();
    const addObj = (content) => {
      objs.push(content);
      return objs.length;
    };

    const idCatalog = addObj('');
    const idPages = addObj('');
    const idFontReg = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
    const idFontBold = addObj('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');

    const pageIds = new Array();
    paginas.forEach((pag) => {
      const streamLines = new Array('BT');
      pag.forEach((ln) => {
        const fontRef = ln.bold ? '/F2' : '/F1';
        streamLines.push(`${fontRef} ${ln.size} Tf 1 0 0 1 48 ${ln.y} Tm ${toWinAnsiHex(ln.text)} Tj`);
      });
      streamLines.push('ET');
      const stream = streamLines.join('\n');
      const idContent = addObj(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`);
      const idPage = addObj(`<< /Type /Page /Parent ${idPages} 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 ${idFontReg} 0 R /F2 ${idFontBold} 0 R >> >> /Contents ${idContent} 0 R >>`);
      pageIds.push(idPage);
    });

    objs[idCatalog - 1] = `<< /Type /Catalog /Pages ${idPages} 0 R >>`;
    objs[idPages - 1] = `<< /Type /Pages /Kids [${pageIds.map((id) => `${id} 0 R`).join(' ')}] /Count ${pageIds.length} >>`;

    let pdf = '%PDF-1.4\n';
    const offsets = new Array(1).fill(0);
    objs.forEach((obj, idx) => {
      offsets.push(pdf.length);
      pdf += `${idx + 1} 0 obj\n${obj}\nendobj\n`;
    });

    const xrefPos = pdf.length;
    pdf += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n`;
    for (let i = 1; i < offsets.length; i++) {
      pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
    }
    pdf += `trailer\n<< /Size ${objs.length + 1} /Root ${idCatalog} 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;

    const bytes = new Uint8Array(pdf.length);
    for (let i = 0; i < pdf.length; i++) bytes[i] = pdf.charCodeAt(i) & 0xff;
    const nombrePdf = titulo.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '') || 'receta_panadera';
    const nombreArchivo = `${nombrePdf}.pdf`;

    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    const b64 = btoa(bin);

    this._hass.callService('porcentaje_panadero', 'preparar_pdf', {
      filename: nombreArchivo,
      data_b64: b64
    }).then(() => {
      const urlReal = `/api/porcentaje_panadero/pdf/${encodeURIComponent(nombreArchivo)}?t=${Date.now()}`;
      const a = document.createElement('a');
      a.href = urlReal;
      a.download = nombreArchivo;
      document.body.appendChild(a);
      a.click();
      a.remove();
    });
  }

  getCardSize() { return 14; }
  getGridOptions() { return { columns: 12, min_columns: 6 }; }
}
if (!customElements.get('porcentaje-panadero-control-panel-card')) {
  customElements.define('porcentaje-panadero-control-panel-card', PorcentajePanaderoControlPanelCard);
}



// PorcentajePanaderoControlTermicoCard

class PorcentajePanaderoControlTermicoCard extends HTMLElement {
  constructor() { 
    super(); 
    this.attachShadow({ mode: 'open' }); 
    this._htmlInyectado = false;
  }
  
  set hass(hass) { 
    this._hass = hass; 
    if (!this.content) this.initCard(); 
    this.updateCard(); 
  }
  
  setConfig(config) { 
    this.config = config; 
  }

  initCard() {
    const style = document.createElement('style');
    style.textContent = [
      'ha-card { padding: 16px; font-family: var(--paper-font-body1_-_font-family, inherit); box-sizing: border-box; }',
      '.main-title { font-size: 16px; font-weight: bold; color: var(--primary-text-color); display: flex; align-items: center; gap: 8px; margin-bottom: 16px; }',
      '.main-title ha-icon { color: var(--error-color, #db4437); }',
      '.section-divider { border-top: 1px solid var(--divider-color, #e0e0e0); margin: 20px 0 12px 0; padding-top: 12px; font-size: 14px !important; font-weight: bold; color: var(--primary-color); letter-spacing: 0.5px; text-transform: uppercase; }',
      '.section-head-bar { border-left: 3px solid currentColor; padding-left: 10px; }',
	  '.section-divider:first-of-type { border-top: none; margin-top: 0; padding-top: 0; }',
      '.tile-row { display: flex; justify-content: space-between; align-items: center; padding: 12px; margin-bottom: 8px; border-radius: 12px; background-color: var(--card-background-color, #fff); border: 1px solid var(--divider-color, rgba(0,0,0,0.1)); gap: 12px; }',
      '.tile-row-stack { flex-direction: column; align-items: stretch; gap: 8px; }',
      '.tile-bottom-row { display: flex; justify-content: space-between; align-items: center; gap: 12px; width: 100%; }',
      '.tile-row-resultado { background-color: rgba(33, 150, 243, 0.08); border: 1px solid rgba(33, 150, 243, 0.35); margin-top: 4px; }',
      '.tile-row-select { flex-direction: column; align-items: flex-start; gap: 6px; }',
      '.tile-info { flex: 1; display: flex; flex-direction: column; min-width: 0; }',
      '.tile-name { font-size: 13px; font-weight: 500; color: var(--secondary-text-color); text-transform: uppercase; line-height: 1.3; }',
      '.tile-state { font-size: 1.2rem; font-weight: bold; color: var(--primary-text-color); }',
      '.tile-control { width: 52%; display: flex; align-items: center; gap: 6px; }',
      '.custom-slider-input { flex: 1; height: 20px; display: block !important; opacity: 1 !important; visibility: visible !important; cursor: pointer; min-width: 0; }',
      '.btn-step { background-color: var(--secondary-background-color, #eee); color: var(--primary-text-color); border: none; width: 26px; height: 26px; border-radius: 6px; font-size: 14px; font-weight: bold; cursor: pointer; display: flex; align-items: center; justify-content: center; user-select: none; -webkit-user-select: none; touch-action: manipulation; flex-shrink: 0; }',
      '.btn-step:active { background-color: var(--divider-color, #ccc); }',
      '.tile-select { width: 100%; padding: 10px; border-radius: 8px; border: 1px solid var(--divider-color, #ccc); background-color: var(--card-background-color, #fff); color: var(--primary-text-color); font-size: 14px; font-weight: bold; cursor: pointer; box-sizing: border-box; }',
      '.badge-status { font-size: 13px; font-weight: bold; color: var(--primary-color); text-transform: uppercase; white-space: nowrap; }',
      '.color-primary { color: #2196f3 !important; }',
      '.ingrediente-row { display: flex; justify-content: space-between; align-items: center; padding: 8px 0; border-bottom: 1px solid var(--divider-color, #e0e0e0); font-size: 14px; }',
      '.ingrediente-nombre { font-weight: 500; }',
      '.ingrediente-gramos { font-weight: bold; font-size: 16px; }',
      '.badge-control { font-size: 11px; padding: 2px 6px; border-radius: 4px; font-weight: bold; background-color: var(--secondary-background-color); color: var(--secondary-text-color); margin-left: 6px; text-transform: uppercase; }',
      '.badge-activo { background-color: rgba(33, 150, 243, 0.15) !important; color: #2196f3 !important; border: 1px solid rgba(33, 150, 243, 0.3); }'
    ].join('\n');

    const card = document.createElement('ha-card'); 
    this.content = document.createElement('div');
    card.appendChild(this.content); 
    this.shadowRoot.appendChild(style); 
    this.shadowRoot.appendChild(card);
  }

  updateCard() {
    if (!this._hass) return;

    const lang = this._hass.language || 'es', isEn = lang.startsWith('en');
    const sensorFisico = this._hass.states['sensor.sensor_ficico_instalado']?.state === 'true' || this._hass.states['sensor.sensor_fisico_instalado']?.state === 'true';
    const origenLevado = this._hass.states['select.origen_temperatura_levado']?.state || 'Manual (Slider)';
    const pctPrefermento = parseFloat(this._hass.states['number.prefermento']?.state || 0);
    const tAguaIdeal = this._hass.states['sensor.pan_temperatura_agua_ideal']?.state || '---';
    const tiempoLevado = this._hass.states['sensor.tiempo_de_levado_estimado']?.state || '---';
    const horaFin = this._hass.states['sensor.hora_de_masa_lista_aproximada']?.state || '---';

    if (!this._htmlInyectado) {
      const titleYaml = this.config && this.config.title ? '<div style="font-size: 24px; font-weight: normal; color: var(--primary-text-color); margin-bottom: 16px; padding: 4px 0 12px 0;">' + escapeHtml(this.config.title) + '</div>' : '';
      const secAgua = isEn ? 'MIXING WATER TEMP. CALCULATION' : 'CÁLCULO TEMPERATURA AGUA AMASADO';
      const secLevado = isEn ? 'PROOFING TEMPERATURE' : 'TEMPERATURA DE LEVADO';
      const secFermentacion = isEn ? 'PROOFING TIME' : 'TIEMPO DE FERMENTACIÓN';
      const subFermentacion = isEn ? '(FORMULA YEAST + PROOFING TEMPERATURE)' : '(LEVADURA DE LA FÓRMULA + TEMPERATURA DE LEVADO)';
      const lblCalc = isEn ? 'CALCULATED' : 'CÁLCULO';
      const lblEstTime = isEn ? 'ESTIMATED PROOFING TIME' : 'TIEMPO ESTIMADO DE LEVADO';
      const lblReadyTime = isEn ? 'APPROX READY TIME' : 'HORA APROXIMADA DE MASA LISTA';

      this.content.innerHTML = [
        titleYaml,
        '<div class="section-divider"><div class="section-head-bar">' + secAgua + '</div></div>',
        '<div id="contenedor-masa"></div>',
        '<div id="contenedor-ambiente-agua"></div>',
        '<div id="contenedor-harina"></div>',
        '<div id="contenedor-prefermento"></div>',
        '<div id="contenedor-amasadora"></div>',
        '<div class="tile-row tile-row-resultado">',
        '  <div class="tile-info">',
        '    <span class="tile-state color-primary" style="margin-top: 0; font-size: 1.35rem;"><span id="val-agua-ideal-termica">---</span> °C</span>',
        '  </div>',
        '  <div class="badge-status color-primary">' + lblCalc + '</div>',
        '</div>',
        '<div class="section-divider"><div class="section-head-bar">' + secLevado + '</div></div>',
        '<div id="contenedor-origen-select"></div>',
        '<div id="contenedor-ambiente-levado"></div>',
        '<div class="section-divider" style="color: #ff9800;">',
        '  <div class="section-head-bar">',
        '    <div>' + secFermentacion + '</div>',
        '    <div style="font-size: 12px; font-weight: normal; color: var(--primary-text-color); text-transform: none; letter-spacing: 0; margin-top: 4px; opacity: 0.85;">' + subFermentacion + '</div>',
        '  </div>',
        '</div>',
        '<div class="ingrediente-row" style="border-bottom: none;"><span class="ingrediente-nombre">' + lblEstTime + '</span><span class="ingrediente-gramos" id="val-tiempo-levado">---</span></div>',
        '<div class="ingrediente-row" style="border-bottom: none;"><span class="ingrediente-nombre">' + lblReadyTime + '</span><span class="ingrediente-gramos" style="color: var(--success-color, #4caf50);" id="val-hora-fin">---</span></div>'
	  ].join('');
      
      this._htmlInyectado = true;
    }

    const formatearHoraSegunHA = (horaStr) => {
      if (!horaStr || !horaStr.includes(':')) return horaStr;
      const partes = horaStr.trim().split(':');
      const h = parseInt(partes[0], 10);
      const m = partes[1];
      if (isNaN(h)) return horaStr;

      const timeFormat = this._hass?.locale?.time_format;
      let usar12h = false;

      if (timeFormat === '12') {
        usar12h = true;
      } else if (timeFormat === '24') {
        usar12h = false;
      } else {
        const langUsuario = this._hass?.locale?.language || this._hass?.language || navigator.language || 'es';
        usar12h = new Intl.DateTimeFormat(langUsuario, { hour: 'numeric' }).resolvedOptions().hour12 === true;
      }

      if (!usar12h) {
        return String(h).padStart(2, '0') + ':' + m;
      }

      const sufijo = h >= 12 ? 'PM' : 'AM';
      const h12 = h % 12 === 0 ? 12 : h % 12;
      return h12 + ':' + m + ' ' + sufijo;
    };

    const refEl = (id, txt) => { const el = this.shadowRoot.getElementById(id); if (el) el.textContent = txt; };
    refEl('val-agua-ideal-termica', tAguaIdeal);
    refEl('val-tiempo-levado', tiempoLevado);
    refEl('val-hora-fin', formatearHoraSegunHA(horaFin));

    const actualizarSelectFila = (contenedorId, nombre, entidad) => {
      const targetDiv = this.shadowRoot.getElementById(contenedorId);
      if (!targetDiv) return;
      
      const entState = this._hass.states[entidad];
      if (!entState) { targetDiv.style.display = 'none'; return; }
      
      const opciones = entState.attributes['options'] || new Array();
      const valorSeleccionado = entState.state || '---';
      const selectExistente = targetDiv.querySelector('.tile-select');
      const opcionesStringActual = opciones.join(',');

      if (!selectExistente || targetDiv._cacheOpcionesSelect !== opcionesStringActual) {
        const containerDiv = document.createElement('div');
        containerDiv.className = 'tile-row tile-row-select';
        const labelSpan = document.createElement('span');
        labelSpan.className = 'tile-name';
        labelSpan.textContent = nombre;
        containerDiv.appendChild(labelSpan);
        const selectEl = document.createElement('select');
        selectEl.className = 'tile-select';
        
        opciones.forEach(opt => {
          const option = document.createElement('option');
          option.value = opt;
          option.textContent = opt.toUpperCase();
          if (opt === valorSeleccionado) option.selected = true;
          selectEl.appendChild(option);
        });
        
        containerDiv.appendChild(selectEl);
        targetDiv.innerHTML = '';
        targetDiv.appendChild(containerDiv);
        targetDiv._cacheOpcionesSelect = opcionesStringActual;
        targetDiv.querySelector('.tile-select').addEventListener('change', (e) => {
          this._hass.callService('select', 'select_option', { entity_id: entidad, option: e.target.value });
        });
      } else if (this.shadowRoot.activeElement !== selectExistente && selectExistente.value !== valorSeleccionado) {
        selectExistente.value = valorSeleccionado;
      }
    };

    const actualizarSliderFila = (contenedorId, nombre, entidad, sufijo = ' °C', manualStep = null) => {
      const targetDiv = this.shadowRoot.getElementById(contenedorId);
      if (!targetDiv) return;
      
      const entState = this._hass.states[entidad];
      if (!entState || entState.state === undefined) { targetDiv.style.display = 'none'; return; }
      
      const val = parseFloat(entState.state);
      const min = entState.attributes.min !== undefined ? entState.attributes.min : 0;
      const max = entState.attributes.max !== undefined ? entState.attributes.max : 40;
      const step = manualStep !== null ? manualStep : (entState.attributes.step !== undefined ? entState.attributes.step : 0.5);
      
      const sliderExistente = targetDiv.querySelector('.custom-slider-input');
      
      if (!sliderExistente) {
        targetDiv.innerHTML = [
          '<div class="tile-row tile-row-stack">',
          '  <span class="tile-name">' + escapeHtml(nombre) + '</span>',
          '  <div class="tile-bottom-row">',
          '    <div class="tile-info"><span class="tile-state">' + val + sufijo + '</span></div>',
          '    <div class="tile-control">',
          '      <button class="btn-step btn-minus">−</button>',
          '      <input type="range" class="custom-slider-input" min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '">',
          '      <button class="btn-step btn-plus">+</button>',
          '    </div>',
          '  </div>',
          '</div>'
        ].join('');

        const inputEl = targetDiv.querySelector('.custom-slider-input');
        const stateEl = targetDiv.querySelector('.tile-state');
        
        const enviarServicio = (nuevoValor) => {
          if (nuevoValor < min) nuevoValor = min;
          if (nuevoValor > max) nuevoValor = max;
          
          const stepStr = step.toString();
          const decimales = stepStr.includes('.') ? stepStr.split('.')[1].length : 0;
          nuevoValor = parseFloat(nuevoValor.toFixed(decimales));
          
          stateEl.textContent = nuevoValor + sufijo;
          inputEl.value = nuevoValor;
          this._hass.callService('number', 'set_value', { entity_id: entidad, value: nuevoValor });
        };

        inputEl.addEventListener('input', (e) => {
          enviarServicio(parseFloat(e.target.value));
        });

        const configurarBotonContinuo = (btn, delta) => {
          let timerInicio = null;
          let intervalo = null;
          let mantuvoPulsado = false;
          let ultimoEnvioHA = 0;

          const detener = () => {
            clearTimeout(timerInicio);
            clearInterval(intervalo);
            if (mantuvoPulsado) {
              inputEl.dataset.bloqueadoHasta = Date.now() + 500;
              enviarServicio(parseFloat(inputEl.value));
              mantuvoPulsado = false;
            } else {
              delete inputEl.dataset.bloqueadoHasta;
            }
          };

          const pasoContinuo = () => {
            let valActual = parseFloat(inputEl.value) + delta;
            if (valActual < min) valActual = min;
            if (valActual > max) valActual = max;
            const stepStr = step.toString();
            const decimales = stepStr.includes('.') ? stepStr.split('.')[1].length : 0;
            valActual = parseFloat(valActual.toFixed(decimales));
            stateEl.textContent = valActual + sufijo;
            inputEl.value = valActual;

            const ahora = Date.now();
            if (ahora - ultimoEnvioHA > 250) {
              ultimoEnvioHA = ahora;
              this._hass.callService('number', 'set_value', { entity_id: entidad, value: valActual });
            }
          };

          btn.addEventListener('pointerdown', (e) => {
            if (e.button !== 0 && e.pointerType === 'mouse') return;
            mantuvoPulsado = false;
            inputEl.dataset.bloqueadoHasta = Date.now() + 60000;
            timerInicio = setTimeout(() => {
              mantuvoPulsado = true;
              pasoContinuo();
              intervalo = setInterval(pasoContinuo, 90);
            }, 350);
          });

          btn.addEventListener('pointerup', detener);
          btn.addEventListener('pointerleave', detener);
          btn.addEventListener('pointercancel', detener);
          btn.addEventListener('click', () => {
            if (!mantuvoPulsado) {
              inputEl.dataset.bloqueadoHasta = Date.now() + 400;
              enviarServicio(parseFloat(inputEl.value) + delta);
            }
          });
        };

        configurarBotonContinuo(targetDiv.querySelector('.btn-minus'), -step);
        configurarBotonContinuo(targetDiv.querySelector('.btn-plus'), step);

      } else {
        const nameEl = targetDiv.querySelector('.tile-name');
        if (nameEl && nameEl.textContent !== nombre) nameEl.textContent = nombre;

        const bloqueado = parseInt(sliderExistente.dataset.bloqueadoHasta || '0', 10) > Date.now();
        if (this.shadowRoot.activeElement !== sliderExistente && !bloqueado) {
          sliderExistente.value = val;
          const stateEl = targetDiv.querySelector('.tile-state');
          if (stateEl) stateEl.textContent = val + sufijo;
        }
      }
    };

    actualizarSliderFila('contenedor-masa', isEn ? 'FINAL DOUGH TEMPERATURE' : 'TEMPERATURA FINAL DE LA MASA', 'number.temperatura_objetivo_masa');

    const divAmbAgua = this.shadowRoot.getElementById('contenedor-ambiente-agua');
    if (divAmbAgua) {
      const lblAmb = isEn ? 'AMBIENT TEMPERATURE' : 'TEMPERATURA AMBIENTE';
      if (!sensorFisico) {
        divAmbAgua.style.display = 'block';
        actualizarSliderFila('contenedor-ambiente-agua', lblAmb, 'number.temperatura_ambiente');
      } else {
        divAmbAgua.style.display = 'block';
        const tAmbSens = this._hass.states['sensor.temperatura_real']?.state || '0';
        const lblSens = isEn ? 'PHYSICAL SENSOR' : 'SENSOR FÍSICO';
        divAmbAgua.innerHTML = [
          '<div class="tile-row tile-row-stack">',
          '  <span class="tile-name">' + lblAmb + ' <span class="badge-control badge-activo">SENSOR</span></span>',
          '  <div class="tile-bottom-row">',
          '    <div class="tile-info"><span class="tile-state">' + tAmbSens + ' °C</span></div>',
          '    <div class="badge-status">' + lblSens + '</div>',
          '  </div>',
          '</div>'
        ].join('');
      }
    }

    actualizarSliderFila('contenedor-harina', isEn ? 'FLOUR TEMPERATURE' : 'TEMPERATURA DE LA HARINA', 'number.temperatura_harina');

    const divPref = this.shadowRoot.getElementById('contenedor-prefermento');
    if (divPref) {
      if (pctPrefermento > 0) {
        divPref.style.display = 'block';
        actualizarSliderFila('contenedor-prefermento', isEn ? 'PREFERMENT TEMPERATURE' : 'TEMPERATURA DEL PREFERMENTO', 'number.temperatura_prefermento');
      } else {
        divPref.style.display = 'none';
      }
    }

    actualizarSliderFila('contenedor-amasadora', isEn ? 'MIXER FRICTION TEMPERATURE' : 'TEMPERATURA FRICCIÓN AMASADORA', 'number.temperatura_friccion_amasadora');

    const divOrigen = this.shadowRoot.getElementById('contenedor-origen-select');
    if (divOrigen) {
      if (sensorFisico) {
        divOrigen.style.display = 'block';
        const lblSel = isEn ? 'Select temperature source' : 'Selecciona origen de temperatura';
        actualizarSelectFila('contenedor-origen-select', lblSel, 'select.origen_temperatura_levado');
      } else {
        divOrigen.style.display = 'none';
      }
    }

    const divAmbLevado = this.shadowRoot.getElementById('contenedor-ambiente-levado');
    if (divAmbLevado) {
      const lblAmb = isEn ? 'AMBIENT TEMPERATURE' : 'TEMPERATURA AMBIENTE';

      if (sensorFisico) {
        divAmbLevado.style.display = 'block';
        if (origenLevado === 'Sensor Físico') {
          const tReal = this._hass.states['sensor.temperatura_real']?.state || '0';
          const lblReal = isEn ? 'REAL READING' : 'LECTURA REAL';
          divAmbLevado.innerHTML = [
            '<div class="tile-row tile-row-stack">',
            '  <span class="tile-name">' + lblAmb + ' <span class="badge-control badge-activo">SENSOR</span></span>',
            '  <div class="tile-bottom-row">',
            '    <div class="tile-info"><span class="tile-state">' + tReal + ' °C</span></div>',
            '    <div class="badge-status">' + lblReal + '</div>',
            '  </div>',
            '</div>'
          ].join('');
        } else if (origenLevado === 'Manual (Slider)') {
          actualizarSliderFila('contenedor-ambiente-levado', isEn ? 'MANUAL ADJUST' : 'AJUSTE MANUAL', 'number.temperatura_ambiente');
        }
      } else {
        divAmbLevado.style.display = 'block';
        actualizarSliderFila('contenedor-ambiente-levado', lblAmb, 'number.temperatura_ambiente');
      }
    }
  }
  
  getCardSize() { return 8; }
  getGridOptions() { return { columns: 12, min_columns: 6 }; }
}
if (!customElements.get('porcentaje-panadero-control-termico-card')) {
  customElements.define('porcentaje-panadero-control-termico-card', PorcentajePanaderoControlTermicoCard);
}



// PorcentajePanaderoCalculadoraCard

class PorcentajePanaderoCalculadoraCard extends HTMLElement {
  constructor() { 
    super(); 
    this.attachShadow({ mode: 'open' }); 
    this._htmlInyectado = false;
    this._modoPiezas = false;
    this._numPiezas = 1;
    this._pesoPieza = 1000;
  }
  
  set hass(hass) { 
    this._hass = hass; 
    if (!this.content) this.initCard(); 
    this.updateCard(); 
    this.registrarEscuchaHarinasCalculadora();
  }
  
  setConfig(config) { 
    this.config = config; 
  }

  connectedCallback() {
    this.registrarEscuchaHarinasCalculadora();
  }

  registrarEscuchaHarinasCalculadora() {
    if (!this._escuchaHarinasCalculadoraRegistrada && this._hass && this._hass.connection) {
      this._hass.connection.subscribeEvents(() => {
        const selectoresIds = ['combo-h1', 'combo-h2', 'combo-h3'];
        selectoresIds.forEach(id => {
          const contenedor = this.shadowRoot.getElementById(id);
          if (contenedor) {
            delete contenedor._cacheOpciones;
          }
        });
        this.updateCard();
      }, "porcentaje_panadero_harinas_actualizadas");
      this._escuchaHarinasCalculadoraRegistrada = true;
    }
  }

  initCard() {
    const style = document.createElement('style');
    style.textContent = `
      ha-card { padding: 16px; font-family: var(--paper-font-body1_-_font-family, inherit); box-sizing: border-box; }
      .section-divider { border-top: 1px solid var(--divider-color, #e0e0e0); margin: 20px 0 12px 0; padding-top: 12px; font-size: 13px !important; font-weight: bold; letter-spacing: 1px; text-transform: uppercase; display: flex; align-items: center; gap: 6px; }
      .section-divider:first-of-type { border-top: none; margin-top: 0; padding-top: 0; }
      .section-divider ha-icon { color: inherit; }
      .tile-row { display: flex; justify-content: space-between; align-items: center; padding: 12px; margin-bottom: 8px; border-radius: 12px; background-color: var(--card-background-color, #fff); border: 1px solid var(--divider-color, rgba(0,0,0,0.1)); gap: 12px; }
      .tile-row-select { flex-direction: column; align-items: flex-start; gap: 6px; }
      .tile-row-harina-combo { flex-direction: column; align-items: stretch; gap: 10px; }
      .tile-harina-bottom { display: flex; justify-content: space-between; align-items: center; gap: 12px; width: 100%; }
      .tile-info { flex: 1; display: flex; flex-direction: column; min-width: 0; }
      .tile-name { font-size: 14px; font-weight: 500; color: var(--secondary-text-color); text-transform: uppercase; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .tile-state { font-size: 1.2rem; font-weight: bold; color: var(--primary-text-color); margin-top: 2px; }
      .tile-state-leva-tipo { font-size: 1.05rem !important; font-weight: bold; margin-top: 2px; text-transform: uppercase; }
      .tile-control { width: 40%; display: flex; align-items: center; gap: 6px; }
      .custom-slider-input { flex: 1; height: 20px; display: block !important; opacity: 1 !important; visibility: visible !important; cursor: pointer; min-width: 0; }
      .btn-step { background-color: var(--secondary-background-color, #eee); color: var(--primary-text-color); border: none; width: 26px; height: 26px; border-radius: 6px; font-size: 14px; font-weight: bold; cursor: pointer; display: flex; align-items: center; justify-content: center; user-select: none; -webkit-user-select: none; touch-action: manipulation; flex-shrink: 0; }
      .btn-step:active { background-color: var(--divider-color, #ccc); }
      .tile-select { width: 100%; padding: 10px; border-radius: 8px; border: 1px solid var(--divider-color, #ccc); background-color: var(--card-background-color, #fff); color: var(--primary-text-color); font-size: 14px; font-weight: bold; cursor: pointer; width: 100%; box-sizing: border-box; }
      .badge-status { font-size: 13px; font-weight: bold; text-transform: uppercase; }
      .btn-tile-action { color: white; border: none; padding: 10px 16px; border-radius: 8px; font-weight: bold; cursor: pointer; font-size: 13px; text-transform: uppercase; transition: opacity 0.1s ease; }
      .btn-tile-action:active { opacity: 0.8; }
      .color-green { color: #4caf50 !important; }
      .color-orange { color: #ff9800 !important; }
      .color-primary { color: #2196f3 !important; }
      .color-indigo { color: #3f51b5 !important; }
      .color-deep-orange { color: #ff5722 !important; }
      .btn-primary { background-color: #2196f3; }
      .btn-indigo { background-color: #3f51b5; }
      .btn-deep-orange { background-color: #ff5722; }
      .badge-primary { color: #2196f3; }
      .badge-indigo { color: #3f51b5; }
      .slider-green { accent-color: #4caf50 !important; }
      .slider-orange { accent-color: #ff9800 !important; }
      .slider-primary { accent-color: #2196f3 !important; }
      .slider-indigo { accent-color: #3f51b5 !important; }
      .slider-deep-orange { accent-color: #ff5722 !important; }
      .switch-toggle { position: relative; display: inline-block; width: 44px; height: 24px; flex-shrink: 0; }
      .switch-toggle input { opacity: 0; width: 0; height: 0; }
      .switch-slider { position: absolute; cursor: pointer; top: 0; left: 0; right: 0; bottom: 0; background-color: var(--secondary-background-color, #ccc); transition: .2s; border-radius: 24px; }
      .switch-slider:before { position: absolute; content: ""; height: 18px; width: 18px; left: 3px; bottom: 3px; background-color: white; transition: .2s; border-radius: 50%; }
      input:checked + .switch-slider { background-color: #ff5722; }
      input:checked + .switch-slider:before { transform: translateX(20px); }
      .tile-subtitulo { font-size: 12px; font-weight: normal; color: var(--primary-text-color); text-transform: none; letter-spacing: 0; margin-top: 4px; opacity: 0.85; line-height: 1.35; }
      .masa-mode-bar { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 8px; }
      .masa-seg { display: inline-flex; background: var(--secondary-background-color, #eee); border: 1px solid var(--divider-color, #ccc); border-radius: 999px; padding: 2px; }
      .masa-seg-btn { border: none; background: transparent; color: var(--secondary-text-color); font-size: 11px; font-weight: bold; padding: 4px 10px; border-radius: 999px; cursor: pointer; text-transform: uppercase; transition: all 0.15s ease; }
      .masa-seg-btn.active { background: #4caf50; color: #fff; }
      .piezas-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; margin-top: 8px; }
      .pieza-box { display: flex; flex-direction: column; gap: 4px; background: var(--secondary-background-color, rgba(0,0,0,0.03)); padding: 8px 10px; border-radius: 8px; border: 1px solid var(--divider-color, rgba(0,0,0,0.08)); }
      .pieza-lbl { font-size: 11px; font-weight: bold; color: var(--secondary-text-color); text-transform: uppercase; }
      .pieza-ctrl { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
      .pieza-inp { width: 100%; min-width: 0; text-align: center; border: 1px solid var(--divider-color, #ccc); border-radius: 6px; background: var(--card-background-color, #fff); color: var(--primary-text-color); font-size: 15px; font-weight: bold; height: 28px; box-sizing: border-box; }
    `;
	
    const card = document.createElement('ha-card'); 
    this.content = document.createElement('div');
    card.appendChild(this.content); 
    this.shadowRoot.appendChild(style); 
    this.shadowRoot.appendChild(card);
  }

  updateCard() {
    if (!this._hass) return;

    const lang = this._hass.language || 'es', isEn = lang.startsWith('en');
    const prefermentoState = this._hass.states['number.prefermento'];
    const pctPrefermento = prefermentoState ? parseFloat(prefermentoState.state || 0) : 0;
    const tipoPrefReal = (this._hass.states['select.tipo_de_prefermento']?.state || 'poolish').toLowerCase();
    const extrasSwitch = this._hass.states['switch.habilitar_ingredientes_extras'];
    const extrasActivos = extrasSwitch ? extrasSwitch.state === 'on' : false;
    const marcaHarina1 = this._hass.states['select.harina_principal_1']?.state || (isEn ? 'FLOUR 1' : 'HARINA 1');
    const marcaHarina2 = this._hass.states['select.harina_secundaria_2']?.state || (isEn ? 'FLOUR 2' : 'HARINA 2');
    const marcaHarina3 = this._hass.states['select.harina_secundaria_3']?.state || (isEn ? 'FLOUR 3' : 'HARINA 3');

    if (!this._htmlInyectado) {
      const titleYaml = this.config && this.config.title ? `<div style="font-size: 24px; font-weight: normal; color: var(--primary-text-color); margin-bottom: 16px; padding: 4px 0 12px 0;">${escapeHtml(this.config.title)}</div>` : '';
      
      const secPorcentajes = isEn ? 'BAKER PERCENTAGES' : 'PORCENTAJES';
      const secPrefermento = isEn ? 'BIGA / POOLISH / SOURDOUGH' : 'BIGA / POOLISH / MASA MADRE';

      this.content.innerHTML = `
        ${titleYaml}
        <div id="slider-masa-objetivo"></div>

        <div class="section-divider color-orange"><span>${secPorcentajes}</span></div>
		
        <div id="combo-h1"></div>
        <div id="combo-h2"></div>
        <div id="combo-h3"></div>

        <div id="slider-agua"></div>
        <div id="slider-sal"></div>
        <div id="row-tipo-levadura"></div>
        <div id="slider-leva"></div>
        
        <div class="section-divider color-indigo"><span>${secPrefermento}</span></div>
        <div id="slider-prefermento"></div>
        <div id="select-tipo-prefermento" style="display: none;"></div>
        <div id="slider-leva-prefermento" style="display: none;"></div>
        <div id="slider-inoculo-mm" style="display: none;"></div>
        <div id="slider-hidratacion-mm" style="display: none;"></div>
        <div id="select-harina-prefermento" style="display: none;"></div>
        
        <div class="section-divider color-deep-orange"><span>${isEn ? 'EXTRA INGREDIENTS' : 'INGREDIENTES EXTRAS'}</span></div>
        <div id="row-habilitar-extras"></div>
        
        <div id="slider-malta" style="display: none;"></div>
        <div id="slider-azucar" style="display: none;"></div>
        <div id="slider-leche-polvo" style="display: none;"></div>
        <div id="slider-leche-liquida" style="display: none;"></div>
        <div id="slider-tang-zhong" style="display: none;"></div>
        <div id="row-tz-base-liquida" style="display: none;"></div>
        <div id="slider-huevo" style="display: none;"></div>
        <div id="slider-mantequilla" style="display: none;"></div>
        <div id="slider-aove" style="display: none;"></div>
        <div id="row-calcular-hidratacion-real" style="display: none;"></div>
      `;
      
      this._htmlInyectado = true;
    }

    const actualizarSelectFila = (contenedorId, nombre, entidad) => {
      const targetDiv = this.shadowRoot.getElementById(contenedorId);
      if (!targetDiv) return;
      
      const entState = this._hass.states[entidad];
      if (!entState) { targetDiv.style.display = 'none'; return; }
      
      const opciones = entState.attributes['options'] || [];
      const valorSeleccionado = entState.state || '---';
      
      const opcionesString = opciones.join(',');
      let selectEl = targetDiv.querySelector('.tile-select');

      if (!selectEl || targetDiv._cacheOpciones !== opcionesString) {
        const containerDiv = document.createElement('div');
        containerDiv.className = 'tile-row tile-row-select';
        
        const labelSpan = document.createElement('span');
        labelSpan.className = 'tile-name';
        labelSpan.textContent = nombre;
        containerDiv.appendChild(labelSpan);
        
        selectEl = document.createElement('select');
        selectEl.className = 'tile-select';
        
        opciones.forEach(opt => {
          const option = document.createElement('option');
          option.value = opt;
          option.textContent = opt.toUpperCase();
          if (opt === valorSeleccionado) option.selected = true;
          selectEl.appendChild(option);
        });
        
        containerDiv.appendChild(selectEl);
        targetDiv.innerHTML = '';
        targetDiv.appendChild(containerDiv);
        targetDiv._cacheOpciones = opcionesString;
        
        selectEl.addEventListener('change', (e) => {
          this._hass.callService('select', 'select_option', { entity_id: entidad, option: e.target.value });
        });
      } else {
        // Si la lista de harinas es la misma, solo actualizamos la opción seleccionada visualmente
        if (this.shadowRoot.activeElement !== selectEl && selectEl.value !== valorSeleccionado) {
          selectEl.value = valorSeleccionado;
        }
      }
      targetDiv.style.display = 'block';
    };

    const actualizarSliderFila = (contenedorId, nombre, entidad, sufijo = '%', manualStep = null, claseColorSlider = 'slider-orange', subtitulo = '') => {
      const targetDiv = this.shadowRoot.getElementById(contenedorId);
      if (!targetDiv) return;
      
      const entState = this._hass.states[entidad];
      if (!entState || entState.state === undefined) { targetDiv.style.display = 'none'; return; }
      
      const val = parseFloat(entState.state);
      const min = entState.attributes.min !== undefined ? entState.attributes.min : 0;
      const max = entState.attributes.max !== undefined ? entState.attributes.max : 100;
      const step = manualStep !== null ? manualStep : (entState.attributes.step !== undefined ? entState.attributes.step : 1);
      
      const sliderExistente = targetDiv.querySelector('.custom-slider-input');
      const subHtml = subtitulo ? `<span class="tile-subtitulo">${escapeHtml(subtitulo)}</span>` : '';
      
      if (!sliderExistente) {
        targetDiv.innerHTML = `
          <div class="tile-row">
            <div class="tile-info"><span class="tile-name">${escapeHtml(nombre)}</span><span class="tile-state">${val} ${sufijo}</span>${subHtml}</div>
            <div class="tile-control">
              <button class="btn-step btn-minus">−</button>
              <input type="range" class="custom-slider-input ${claseColorSlider}" min="${min}" max="${max}" step="${step}" value="${val}">
              <button class="btn-step btn-plus">+</button>
            </div>
          </div>
        `;
        
        const inputEl = targetDiv.querySelector('.custom-slider-input');
        const stateEl = targetDiv.querySelector('.tile-state');
        
        const enviarServicio = (nuevoValor) => {
          if (nuevoValor < min) nuevoValor = min;
          if (nuevoValor > max) nuevoValor = max;
          
          const stepStr = step.toString();
          const decimales = stepStr.includes('.') ? stepStr.split('.')[1].length : 0;
          nuevoValor = parseFloat(nuevoValor.toFixed(decimales));
          
          stateEl.textContent = `${nuevoValor} ${sufijo}`;
          inputEl.value = nuevoValor;
          this._hass.callService('number', 'set_value', { entity_id: entidad, value: nuevoValor });
        };

        inputEl.addEventListener('input', (e) => {
          enviarServicio(parseFloat(e.target.value));
        });

        const configurarBotonContinuo = (btn, delta) => {
          let timerInicio = null;
          let intervalo = null;
          let mantuvoPulsado = false;
          let ultimoEnvioHA = 0;

          const detener = () => {
            clearTimeout(timerInicio);
            clearInterval(intervalo);
            if (mantuvoPulsado) {
              inputEl.dataset.bloqueadoHasta = Date.now() + 500;
              enviarServicio(parseFloat(inputEl.value));
              mantuvoPulsado = false;
            } else {
              delete inputEl.dataset.bloqueadoHasta;
            }
          };

          const pasoContinuo = () => {
            let valActual = parseFloat(inputEl.value) + delta;
            if (valActual < min) valActual = min;
            if (valActual > max) valActual = max;
            const stepStr = step.toString();
            const decimales = stepStr.includes('.') ? stepStr.split('.')[1].length : 0;
            valActual = parseFloat(valActual.toFixed(decimales));
            stateEl.textContent = `${valActual} ${sufijo}`;
            inputEl.value = valActual;

            const ahora = Date.now();
            if (ahora - ultimoEnvioHA > 250) {
              ultimoEnvioHA = ahora;
              this._hass.callService('number', 'set_value', { entity_id: entidad, value: valActual });
            }
          };

          btn.addEventListener('pointerdown', (e) => {
            if (e.button !== 0 && e.pointerType === 'mouse') return;
            mantuvoPulsado = false;
            inputEl.dataset.bloqueadoHasta = Date.now() + 60000;
            timerInicio = setTimeout(() => {
              mantuvoPulsado = true;
              pasoContinuo();
              intervalo = setInterval(pasoContinuo, 90);
            }, 350);
          });

          btn.addEventListener('pointerup', detener);
          btn.addEventListener('pointerleave', detener);
          btn.addEventListener('pointercancel', detener);
          btn.addEventListener('click', () => {
            if (!mantuvoPulsado) {
              inputEl.dataset.bloqueadoHasta = Date.now() + 400;
              enviarServicio(parseFloat(inputEl.value) + delta);
            }
          });
        };

        configurarBotonContinuo(targetDiv.querySelector('.btn-minus'), -step);
        configurarBotonContinuo(targetDiv.querySelector('.btn-plus'), step);

      } else {
        const nameEl = targetDiv.querySelector('.tile-name');
        if (nameEl && nameEl.textContent !== nombre) nameEl.textContent = nombre;

        const bloqueado = parseInt(sliderExistente.dataset.bloqueadoHasta || '0', 10) > Date.now();
        if (this.shadowRoot.activeElement !== sliderExistente && !bloqueado) {
          sliderExistente.value = val;
          const stateEl = targetDiv.querySelector('.tile-state');
          if (stateEl) stateEl.textContent = `${val} ${sufijo}`;
        }
      }
    };

    const actualizarHarinaCombo = (contenedorId, etiquetaPlaceholder, entidadSelect, entidadNumber, claseColorSlider = 'slider-orange') => {
      const targetDiv = this.shadowRoot.getElementById(contenedorId);
      if (!targetDiv) return;

      const selState = this._hass.states[entidadSelect];
      const numState = this._hass.states[entidadNumber];
      if (!selState || !numState || numState.state === undefined) {
        targetDiv.style.display = 'none';
        return;
      }

      const opciones = selState.attributes['options'] || [];
      const valorSeleccionado = selState.state || '---';
      const opcionesString = opciones.join(',');

      const val = parseFloat(numState.state);
      const min = numState.attributes.min !== undefined ? numState.attributes.min : 0;
      const max = numState.attributes.max !== undefined ? numState.attributes.max : 100;
      const step = numState.attributes.step !== undefined ? numState.attributes.step : 1;

      let selectEl = targetDiv.querySelector('.tile-select');
      let sliderEl = targetDiv.querySelector('.custom-slider-input');

      if (!selectEl || !sliderEl) {
        const containerDiv = document.createElement('div');
        containerDiv.className = 'tile-row tile-row-harina-combo';

        selectEl = document.createElement('select');
        selectEl.className = 'tile-select';
        selectEl.setAttribute('aria-label', etiquetaPlaceholder);
        opciones.forEach(opt => {
          const option = document.createElement('option');
          option.value = opt;
          option.textContent = opt.toUpperCase();
          if (opt === valorSeleccionado) option.selected = true;
          selectEl.appendChild(option);
        });
        containerDiv.appendChild(selectEl);

        const bottomDiv = document.createElement('div');
        bottomDiv.className = 'tile-harina-bottom';
        bottomDiv.innerHTML = `
          <div class="tile-info"><span class="tile-state">${val} %</span></div>
          <div class="tile-control">
            <button class="btn-step btn-minus">−</button>
            <input type="range" class="custom-slider-input ${claseColorSlider}" min="${min}" max="${max}" step="${step}" value="${val}">
            <button class="btn-step btn-plus">+</button>
          </div>
        `;
        containerDiv.appendChild(bottomDiv);

        targetDiv.innerHTML = '';
        targetDiv.appendChild(containerDiv);
        targetDiv._cacheOpciones = opcionesString;

        selectEl.addEventListener('change', (e) => {
          this._hass.callService('select', 'select_option', { entity_id: entidadSelect, option: e.target.value });
        });

        const inputEl = targetDiv.querySelector('.custom-slider-input');
        const stateEl = targetDiv.querySelector('.tile-state');

        const enviarServicio = (nuevoValor) => {
          if (nuevoValor < min) nuevoValor = min;
          if (nuevoValor > max) nuevoValor = max;
          
		  const stepStr = step.toString();
          const decimales = stepStr.includes('.') ? stepStr.split('.')[1].length : 0;
          nuevoValor = parseFloat(nuevoValor.toFixed(decimales));

          stateEl.textContent = `${nuevoValor} %`;
          inputEl.value = nuevoValor;
          this._hass.callService('number', 'set_value', { entity_id: entidadNumber, value: nuevoValor });
        };

        inputEl.addEventListener('input', (e) => enviarServicio(parseFloat(e.target.value)));

        const configurarBotonContinuo = (btn, delta) => {
          let timerInicio = null;
          let intervalo = null;
          let mantuvoPulsado = false;
          let ultimoEnvioHA = 0;

          const detener = () => {
            clearTimeout(timerInicio);
            clearInterval(intervalo);
            if (mantuvoPulsado) {
              inputEl.dataset.bloqueadoHasta = Date.now() + 500;
              enviarServicio(parseFloat(inputEl.value));
              mantuvoPulsado = false;
            } else {
              delete inputEl.dataset.bloqueadoHasta;
            }
          };

          const pasoContinuo = () => {
            let valActual = parseFloat(inputEl.value) + delta;
            if (valActual < min) valActual = min;
            if (valActual > max) valActual = max;
            const stepStr = step.toString();
            const decimales = stepStr.includes('.') ? stepStr.split('.')[1].length : 0;
            valActual = parseFloat(valActual.toFixed(decimales));
            stateEl.textContent = `${valActual} %`;
            inputEl.value = valActual;

            const ahora = Date.now();
            if (ahora - ultimoEnvioHA > 250) {
              ultimoEnvioHA = ahora;
              this._hass.callService('number', 'set_value', { entity_id: entidadNumber, value: valActual });
            }
          };

          btn.addEventListener('pointerdown', (e) => {
            if (e.button !== 0 && e.pointerType === 'mouse') return;
            mantuvoPulsado = false;
            inputEl.dataset.bloqueadoHasta = Date.now() + 60000;
            timerInicio = setTimeout(() => {
              mantuvoPulsado = true;
              pasoContinuo();
              intervalo = setInterval(pasoContinuo, 90);
            }, 350);
          });

          btn.addEventListener('pointerup', detener);
          btn.addEventListener('pointerleave', detener);
          btn.addEventListener('pointercancel', detener);
          btn.addEventListener('click', () => {
            if (!mantuvoPulsado) {
              inputEl.dataset.bloqueadoHasta = Date.now() + 400;
              enviarServicio(parseFloat(inputEl.value) + delta);
            }
          });
        };

        configurarBotonContinuo(targetDiv.querySelector('.btn-minus'), -step);
        configurarBotonContinuo(targetDiv.querySelector('.btn-plus'), step);

      } else {
        if (targetDiv._cacheOpciones !== opcionesString) {
          selectEl.innerHTML = '';
          opciones.forEach(opt => {
            const option = document.createElement('option');
            option.value = opt;
            option.textContent = opt.toUpperCase();
            if (opt === valorSeleccionado) option.selected = true;
            selectEl.appendChild(option);
          });
          targetDiv._cacheOpciones = opcionesString;
        } else if (this.shadowRoot.activeElement !== selectEl && selectEl.value !== valorSeleccionado) {
          selectEl.value = valorSeleccionado;
        }

        const bloqueado = parseInt(sliderEl.dataset.bloqueadoHasta || '0', 10) > Date.now();
        if (this.shadowRoot.activeElement !== sliderEl && !bloqueado) {
          sliderEl.value = val;
          const stateEl = targetDiv.querySelector('.tile-state');
          if (stateEl) stateEl.textContent = `${val} %`;
        }
      }

      targetDiv.style.display = 'block';
    };

    const divMasa = this.shadowRoot.getElementById('slider-masa-objetivo');
    if (divMasa) {
      const entMasa = this._hass.states['number.masa_final_objetivo'];
      const valMasa = entMasa ? parseFloat(entMasa.state || 1000) : 1000;
      const minMasa = entMasa?.attributes?.min ?? 100;
      const maxMasa = entMasa?.attributes?.max ?? 50000;

      const pSrv = this._hass.states['sensor.receta_en_el_obrador']?.attributes?.piezas_estado;
      if (pSrv && divMasa.querySelector('#inp-num-piezas') !== this.shadowRoot.activeElement && divMasa.querySelector('#inp-peso-pieza') !== this.shadowRoot.activeElement) {
        this._modoPiezas = Boolean(pSrv.modo_piezas);
        this._numPiezas = Number(pSrv.num_piezas) || 1;
        this._pesoPieza = Number(pSrv.peso_pieza) || 1000;
        const iP = divMasa.querySelector('#inp-num-piezas');
        const iW = divMasa.querySelector('#inp-peso-pieza');
        if (iP) iP.value = this._numPiezas;
        if (iW) iW.value = this._pesoPieza;
      }

      if (!divMasa._initModoPiezas) {
        divMasa._initModoPiezas = true;
        const row = document.createElement('div');
        row.className = 'tile-row';
        row.style.flexDirection = 'column';
        row.style.alignItems = 'stretch';

        const topBar = document.createElement('div');
        topBar.className = 'masa-mode-bar';

        const infoBox = document.createElement('div');
        infoBox.className = 'tile-info';
        const lblName = document.createElement('span');
        lblName.className = 'tile-name';
        lblName.textContent = isEn ? 'TOTAL DOUGH WEIGHT' : 'CANTIDAD DE MASA';
        const lblState = document.createElement('span');
        lblState.className = 'tile-state';
        lblState.id = 'masa-total-display';
        infoBox.append(lblName, lblState);

        const seg = document.createElement('div');
        seg.className = 'masa-seg';
        const btnTotal = document.createElement('button');
        btnTotal.type = 'button';
        btnTotal.className = 'masa-seg-btn active';
        btnTotal.id = 'btn-masa-total';
        btnTotal.textContent = isEn ? 'Total (g)' : 'Total (g)';

        const btnPiezas = document.createElement('button');
        btnPiezas.type = 'button';
        btnPiezas.className = 'masa-seg-btn';
        btnPiezas.id = 'btn-masa-piezas';
        btnPiezas.textContent = isEn ? 'Pieces × Wt' : 'Piezas × Peso';

        seg.append(btnTotal, btnPiezas);
        topBar.append(infoBox, seg);

        const ctrlSlider = document.createElement('div');
        ctrlSlider.className = 'tile-control';
        ctrlSlider.id = 'box-masa-slider';
        ctrlSlider.style.width = '100%';

        const btnMenos = document.createElement('button');
        btnMenos.className = 'btn-step';
        btnMenos.textContent = '−';

        const slider = document.createElement('input');
        slider.type = 'range';
        slider.className = 'custom-slider-input slider-green';
        slider.id = 'inp-masa-slider';
        slider.min = minMasa;
        slider.max = maxMasa;
        slider.step = 10;
        slider.value = valMasa;

        const btnMas = document.createElement('button');
        btnMas.className = 'btn-step';
        btnMas.textContent = '+';

        ctrlSlider.append(btnMenos, slider, btnMas);

        const boxPiezas = document.createElement('div');
        boxPiezas.className = 'piezas-grid';
        boxPiezas.id = 'box-masa-piezas';
        boxPiezas.style.display = 'none';

        const crearCajaNum = (titulo, valInicial, idInp) => {
          const box = document.createElement('div');
          box.className = 'pieza-box';
          const lbl = document.createElement('span');
          lbl.className = 'pieza-lbl';
          lbl.textContent = titulo;
          const inp = document.createElement('input');
          inp.type = 'number';
          inp.className = 'pieza-inp';
          inp.id = idInp;
          inp.min = 1;
          inp.value = valInicial;
          box.append(lbl, inp);
          return { box, inp };
        };

        const cPiezas = crearCajaNum(isEn ? 'Pieces' : 'Piezas', this._numPiezas, 'inp-num-piezas');
        const cPeso = crearCajaNum(isEn ? 'Unit weight (g)' : 'Peso unidad (g)', this._pesoPieza, 'inp-peso-pieza');
        boxPiezas.append(cPiezas.box, cPeso.box);

        row.append(topBar, ctrlSlider, boxPiezas);
        divMasa.innerHTML = '';
        divMasa.appendChild(row);

        const enviarMasa = (v) => {
          const clamped = Math.min(maxMasa, Math.max(minMasa, Math.round(v)));
          slider.value = clamped;
          const d = divMasa.querySelector('#masa-total-display');
          if (d && !this._modoPiezas) d.textContent = `${clamped} g`;
          this._hass.callService('number', 'set_value', { entity_id: 'number.masa_final_objetivo', value: clamped });
        };

        slider.addEventListener('input', (e) => enviarMasa(parseFloat(e.target.value)));

        const bindMasaHold = (btn, delta) => {
          let tStart = null, iv = null, held = false, lastSend = 0;
          const stop = () => {
            clearTimeout(tStart);
            clearInterval(iv);
            if (held) {
              slider.dataset.bloqueadoHasta = Date.now() + 500;
              enviarMasa(parseFloat(slider.value));
              held = false;
            } else {
              delete slider.dataset.bloqueadoHasta;
            }
          };
          const stepFn = () => {
            const nxt = Math.min(maxMasa, Math.max(minMasa, Math.round(parseFloat(slider.value) + delta)));
            slider.value = nxt;
            const d = divMasa.querySelector('#masa-total-display');
            if (d && !this._modoPiezas) d.textContent = `${nxt} g`;
            if (Date.now() - lastSend > 250) {
              lastSend = Date.now();
              this._hass.callService('number', 'set_value', { entity_id: 'number.masa_final_objetivo', value: nxt });
            }
          };
          btn.addEventListener('pointerdown', (e) => {
            if (e.button !== 0 && e.pointerType === 'mouse') return;
            held = false;
            slider.dataset.bloqueadoHasta = Date.now() + 60000;
            tStart = setTimeout(() => { held = true; stepFn(); iv = setInterval(stepFn, 90); }, 350);
          });
          btn.addEventListener('pointerup', stop);
          btn.addEventListener('pointerleave', stop);
          btn.addEventListener('pointercancel', stop);
          btn.addEventListener('click', () => {
            if (!held) {
              slider.dataset.bloqueadoHasta = Date.now() + 400;
              enviarMasa(parseFloat(slider.value) + delta);
            }
          });
        };

        bindMasaHold(btnMenos, -10);
        bindMasaHold(btnMas, 10);

     const enviarPiezasServidor = () => {
       this._hass.callService('porcentaje_panadero', 'configurar_piezas', {
         modo_piezas: this._modoPiezas,
         num_piezas: this._numPiezas,
         peso_pieza: this._pesoPieza
       });
     };

     const recalcularDesdePiezas = () => {
       this._numPiezas = Math.max(1, parseInt(cPiezas.inp.value, 10) || 1);
       this._pesoPieza = Math.max(1, parseInt(cPeso.inp.value, 10) || 1);
       enviarMasa(this._numPiezas * this._pesoPieza);
       enviarPiezasServidor();
     };

     cPiezas.inp.addEventListener('input', recalcularDesdePiezas);
     cPeso.inp.addEventListener('input', recalcularDesdePiezas);

     btnTotal.addEventListener('click', () => {
       this._modoPiezas = false;
       enviarPiezasServidor();
       this.updateCard();
     });
        btnPiezas.addEventListener('click', () => {
          this._modoPiezas = true;
          const masaActual = parseFloat(this._hass.states['number.masa_final_objetivo']?.state || 1000);
          this._pesoPieza = Math.max(1, Math.round(masaActual / this._numPiezas));
          cPeso.inp.value = this._pesoPieza;
          enviarPiezasServidor();
          this.updateCard();
        });

    }

      const disp = divMasa.querySelector('#masa-total-display');
      const bTot = divMasa.querySelector('#btn-masa-total');
      const bPzs = divMasa.querySelector('#btn-masa-piezas');
      const boxS = divMasa.querySelector('#box-masa-slider');
      const boxP = divMasa.querySelector('#box-masa-piezas');
      const sl = divMasa.querySelector('#inp-masa-slider');

      if (disp) disp.textContent = this._modoPiezas ? `${this._numPiezas} × ${this._pesoPieza} g = ${valMasa} g` : `${valMasa} g`;
      if (bTot) bTot.classList.toggle('active', !this._modoPiezas);
      if (bPzs) bPzs.classList.toggle('active', this._modoPiezas);
      if (boxS) boxS.style.display = this._modoPiezas ? 'none' : 'flex';
      if (boxP) boxP.style.display = this._modoPiezas ? 'grid' : 'none';
      const masaBloq = sl && parseInt(sl.dataset.bloqueadoHasta || '0', 10) > Date.now();
      if (sl && this.shadowRoot.activeElement !== sl && !masaBloq) sl.value = valMasa;
    }

    actualizarHarinaCombo('combo-h1', isEn ? 'FLOUR 1' : 'HARINA 1', 'select.harina_principal_1', 'number.harina_1', 'slider-orange');
    actualizarHarinaCombo('combo-h2', isEn ? 'FLOUR 2' : 'HARINA 2', 'select.harina_secundaria_2', 'number.harina_2', 'slider-orange');
    actualizarHarinaCombo('combo-h3', isEn ? 'FLOUR 3' : 'HARINA 3', 'select.harina_secundaria_3', 'number.harina_3', 'slider-orange');

    actualizarSliderFila('slider-agua', isEn ? 'WATER' : 'AGUA', 'number.agua_hidratacion', '%', null, 'slider-orange');
    actualizarSliderFila('slider-sal', isEn ? 'SALT' : 'SAL', 'number.sal', '%', null, 'slider-orange');

    const divTipoLeva = this.shadowRoot.getElementById('row-tipo-levadura');
    if (divTipoLeva) {
      const btnState = this._hass.states['button.alternar_fresca_seca'];
      if (btnState) {
        const estadoActual = (btnState.state || 'fresca').toUpperCase();
        divTipoLeva.innerHTML = `
          <div class="tile-row">
            <div class="tile-info"><span class="tile-name">${isEn ? 'YEAST TYPE' : 'TIPO LEVADURA'}</span><span class="tile-state-leva-tipo color-orange">${estadoActual}</span></div>
            <button class="btn-tile-action" style="background-color:#ff9800;">${isEn ? 'TOGGLE' : 'ALTERNAR'}</button>
          </div>
        `;
        divTipoLeva.querySelector('.btn-tile-action').addEventListener('click', () => {
          this._hass.callService('button', 'press', { entity_id: 'button.alternar_fresca_seca' });
        });
      }
    }

    actualizarSliderFila('slider-leva', isEn ? 'YEAST' : 'LEVADURA', 'number.levadura', '%', null, 'slider-orange');
    actualizarSliderFila('slider-prefermento', isEn ? 'PREFERMENT' : 'PREFERMENTO', 'number.prefermento', '%', null, 'slider-indigo');

    const divTipoPref = this.shadowRoot.getElementById('select-tipo-prefermento');
    const divLevaPref = this.shadowRoot.getElementById('slider-leva-prefermento');
    const divInoculo = this.shadowRoot.getElementById('slider-inoculo-mm');
    const divHidratMM = this.shadowRoot.getElementById('slider-hidratacion-mm');
    const divHarinaPref = this.shadowRoot.getElementById('select-harina-prefermento');

    if (pctPrefermento > 0) {
      if (divTipoPref) divTipoPref.style.display = 'block';
      if (divHarinaPref) divHarinaPref.style.display = 'block';

      actualizarSelectFila('select-tipo-prefermento', isEn ? 'PREFERMENT TYPE' : 'TIPO PREFERMENTO', 'select.tipo_de_prefermento');

      if (tipoPrefReal !== 'masa madre') {
        if (divLevaPref) divLevaPref.style.display = 'block';
        actualizarSliderFila('slider-leva-prefermento', isEn ? 'PREFERMENT YEAST' : 'LEVADURA PREFERMENTO', 'number.levadura_prefermento', '%', null, 'slider-indigo');
        if (divInoculo) divInoculo.style.display = 'none';
        if (divHidratMM) divHidratMM.style.display = 'none';
      } else {
        if (divLevaPref) divLevaPref.style.display = 'none';
        if (divInoculo) divInoculo.style.display = 'block';
        if (divHidratMM) divHidratMM.style.display = 'block';
        const subInoculo = isEn
          ? '33.3% = RATIO 1:1:1'
          : '33.3% = PROPORCIÓN 1:1:1';
        actualizarSliderFila('slider-inoculo-mm', isEn ? 'SOURDOUGH INOCULUM' : 'INÓCULO MASA MADRE', 'number.inoculo_masa_madre', '%', null, 'slider-indigo', subInoculo);
        actualizarSliderFila('slider-hidratacion-mm', isEn ? 'SOURDOUGH HYDRATION' : 'HIDRATACIÓN MASA MADRE', 'number.hidratacion_masa_madre', '%', null, 'slider-indigo');
	  }

      actualizarSelectFila('select-harina-prefermento', isEn ? 'PREFERMENT FLOUR' : 'HARINA PREFERMENTO', 'select.harina_para_prefermento');
    } else {
      if (divTipoPref) divTipoPref.style.display = 'none';
      if (divLevaPref) divLevaPref.style.display = 'none';
      if (divInoculo) divInoculo.style.display = 'none';
      if (divHidratMM) divHidratMM.style.display = 'none';
      if (divHarinaPref) divHarinaPref.style.display = 'none';
    }

    const divHabilitarExtras = this.shadowRoot.getElementById('row-habilitar-extras');
    if (divHabilitarExtras) {
      const isChecked = extrasActivos ? 'checked' : '';
      divHabilitarExtras.innerHTML = `
        <div class="tile-row">
          <div class="tile-info"><span class="tile-name">${isEn ? 'EXTRAS' : 'EXTRAS'}</span></div>
          <label class="switch-toggle"><input type="checkbox" id="chk-extras" ${isChecked}><span class="switch-slider"></span></label>
        </div>
      `;
      divHabilitarExtras.querySelector('#chk-extras').addEventListener('change', (e) => {
        this._hass.callService('switch', e.target.checked ? 'turn_on' : 'turn_off', { entity_id: 'switch.habilitar_ingredientes_extras' });
      });
    }

    const divMalta = this.shadowRoot.getElementById('slider-malta');
    const divAzucar = this.shadowRoot.getElementById('slider-azucar');
    const divLecheP = this.shadowRoot.getElementById('slider-leche-polvo');
    const divLecheL = this.shadowRoot.getElementById('slider-leche-liquida');
    const divTZ = this.shadowRoot.getElementById('slider-tang-zhong');
    const divTZBase = this.shadowRoot.getElementById('row-tz-base-liquida');
    const divHuevo = this.shadowRoot.getElementById('slider-huevo');
    const divMantequilla = this.shadowRoot.getElementById('slider-mantequilla');
    const divAove = this.shadowRoot.getElementById('slider-aove');
    const divHidratReal = this.shadowRoot.getElementById('row-calcular-hidratacion-real');

    if (extrasActivos) {
      if (divMalta) divMalta.style.display = 'block';
      if (divAzucar) divAzucar.style.display = 'block';
      if (divLecheP) divLecheP.style.display = 'block';
      if (divLecheL) divLecheL.style.display = 'block';
      if (divTZ) divTZ.style.display = 'block';
      if (divHuevo) divHuevo.style.display = 'block';
      if (divMantequilla) divMantequilla.style.display = 'block';
      if (divAove) divAove.style.display = 'block';

      actualizarSliderFila('slider-malta', isEn ? 'MALT' : 'MALTA', 'number.malta', '%', null, 'slider-deep-orange');
      actualizarSliderFila('slider-azucar', isEn ? 'SUGAR' : 'AZÚCAR', 'number.azucar', '%', null, 'slider-deep-orange');
      actualizarSliderFila('slider-leche-polvo', isEn ? 'MILK POWDER 26%' : 'LECHE EN POLVO', 'number.leche_en_polvo', '%', null, 'slider-deep-orange');
      actualizarSliderFila('slider-leche-liquida', isEn ? 'MILK' : 'LECHE', 'number.leche_liquida', '%', null, 'slider-deep-orange');
      actualizarSliderFila('slider-tang-zhong', isEn ? 'TANG-ZHONG' : 'TANG-ZHONG', 'number.tang_zhong', '%', null, 'slider-deep-orange');

      const valLecheLiq = parseFloat(this._hass.states['number.leche_liquida']?.state || 0);
      const valHuevo = parseFloat(this._hass.states['number.huevo']?.state || 0);
      const valTZ = parseFloat(this._hass.states['number.tang_zhong']?.state || 0);

      if (valTZ > 0 && valLecheLiq > 0) {
        if (divTZBase) divTZBase.style.display = 'block';
        const btnTZBase = this._hass.states['button.alternar_tang_zhong_agua_leche'];
        if (btnTZBase) {
          const estadoTZBase = (btnTZBase.attributes['base_liquida'] || btnTZBase.state || 'agua').toUpperCase();
          divTZBase.innerHTML = `
            <div class="tile-row">
              <div class="tile-info"><span class="tile-name">${isEn ? 'TANG-ZHONG BASE' : 'TANG-ZHONG BASE'}</span><span class="tile-state color-deep-orange">${estadoTZBase}</span></div>
              <button class="btn-tile-action btn-deep-orange">${isEn ? 'TOGGLE' : 'ALTERNAR'}</button>
            </div>
          `;
          divTZBase.querySelector('.btn-tile-action').addEventListener('click', () => {
            this._hass.callService('button', 'press', { entity_id: 'button.alternar_tang_zhong_agua_leche' });
          });
        }
      } else {
        if (divTZBase) divTZBase.style.display = 'none';
      }

      actualizarSliderFila('slider-huevo', isEn ? 'EGG' : 'HUEVO', 'number.huevo', '%', null, 'slider-deep-orange');
      actualizarSliderFila('slider-mantequilla', isEn ? 'BUTTER' : 'MANTEQUILLA', 'number.mantequilla', '%', null, 'slider-deep-orange');
      actualizarSliderFila('slider-aove', isEn ? 'EVOO' : 'AOVE', 'number.aove', '%', null, 'slider-deep-orange');

      if (valLecheLiq > 0 || valHuevo > 0) {
        if (divHidratReal) divHidratReal.style.display = 'block';
        const swHidratReal = this._hass.states['switch.calcular_hidratacion_real'];
        if (swHidratReal) {
          const isHidratChecked = swHidratReal.state === 'on' ? 'checked' : '';
          const subHidratReal = isEn
            ? 'DEDUCTS WATER FROM MILK AND/OR EGG FROM TOTAL HYDRATION.'
            : 'DESCUENTA EL AGUA APORTADA POR LA LECHE Y/O EL HUEVO DE LA HIDRATACIÓN TOTAL.';
          divHidratReal.innerHTML = `
            <div class="tile-row">
              <div class="tile-info">
                <span class="tile-name">${isEn ? 'CALCULATE REAL HYDRATION' : 'CALCULAR HIDRATACIÓN REAL'}</span>
                <span class="tile-subtitulo">${subHidratReal}</span>
              </div>
              <label class="switch-toggle"><input type="checkbox" id="chk-hidrat-real" ${isHidratChecked}><span class="switch-slider"></span></label>
            </div>
          `;
          divHidratReal.querySelector('#chk-hidrat-real').addEventListener('change', (e) => {
            this._hass.callService('switch', e.target.checked ? 'turn_on' : 'turn_off', { entity_id: 'switch.calcular_hidratacion_real' });
          });
        }
      } else {
        if (divHidratReal) divHidratReal.style.display = 'none';
      }
    } else {
      if (divMalta) divMalta.style.display = 'none';
      if (divAzucar) divAzucar.style.display = 'none';
      if (divLecheP) divLecheP.style.display = 'none';
      if (divLecheL) divLecheL.style.display = 'none';
      if (divTZ) divTZ.style.display = 'none';
      if (divTZBase) divTZBase.style.display = 'none';
      if (divHuevo) divHuevo.style.display = 'none';
      if (divMantequilla) divMantequilla.style.display = 'none';
      if (divAove) divAove.style.display = 'none';
      if (divHidratReal) divHidratReal.style.display = 'none';
    }
  }
  getCardSize() { return 12; }
  getGridOptions() { return { columns: 12, min_columns: 6 }; }
}
if (!customElements.get('porcentaje-panadero-calculadora-card')) {
  customElements.define('porcentaje-panadero-calculadora-card', PorcentajePanaderoCalculadoraCard);
}



// PorcentajePanaderoNotasCard

class PorcentajePanaderoNotasCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._htmlInyectado = false;
    this._modoEdicion = false;
    this._notifGuardado = false;
    this._ultimaReceta = null;
  }

  set hass(hass) {
    this._hass = hass;
    if (!this.content) this.initCard();
    this.updateCard();
  }

  setConfig(config) {
    this.config = config;
  }

  initCard() {
    const style = document.createElement('style');
    style.textContent = `
      ha-card { padding: 16px; font-family: var(--paper-font-body1_-_font-family, inherit); box-sizing: border-box; }
      .notas-header { display: flex; justify-content: space-between; align-items: center; gap: 10px; margin-bottom: 12px; }
      .notas-receta-tag { font-size: 13px; font-weight: bold; color: var(--accent-color, #ff9800); text-transform: uppercase; letter-spacing: 0.5px; }
      .notas-receta-vacia { font-size: 13px; font-weight: normal; color: var(--secondary-text-color); text-transform: uppercase; letter-spacing: 0.5px; }
      .notas-lectura { word-break: break-word; font-size: 14px; line-height: 1.55; color: var(--primary-text-color); background-color: var(--secondary-background-color, rgba(0,0,0,0.03)); padding: 14px; border-radius: 10px; border: 1px solid var(--divider-color, rgba(0,0,0,0.1)); min-height: 70px; }
      .notas-vacia-msg { color: var(--secondary-text-color); font-style: italic; opacity: 0.85; }
      .notas-md-h2 { border-left: 3px solid var(--accent-color, #ff9800); padding-left: 10px; margin: 16px 0 8px 0; font-weight: bold; text-transform: uppercase; font-size: 13px; color: var(--accent-color, #ff9800); letter-spacing: 0.5px; }
      .notas-md-h2:first-child { margin-top: 2px; }
      .notas-md-h3 { font-weight: bold; font-size: 14px; color: var(--primary-color, #2196f3); margin: 12px 0 4px 0; }
      .notas-md-li { padding-left: 6px; margin: 3px 0; }
      .notas-md-p { margin: 3px 0; }
      .notas-md-spacer { height: 8px; }
      .notas-textarea { width: 100%; min-height: 180px; padding: 12px; border-radius: 10px; border: 1px solid var(--primary-color, #2196f3); background-color: var(--card-background-color, #fff); color: var(--primary-text-color); font-family: inherit; font-size: 14px; line-height: 1.5; resize: vertical; box-sizing: border-box; }
      .notas-textarea:focus { outline: none; border-width: 2px; }
      .notas-acciones { display: flex; justify-content: flex-end; gap: 8px; margin-top: 12px; }
      .btn-notas { height: 36px; padding: 0 16px; font-size: 12px; font-weight: bold; border: none; border-radius: 8px; cursor: pointer; color: white; text-transform: uppercase; display: inline-flex; align-items: center; gap: 6px; transition: opacity 0.15s ease; }
      .btn-notas:active { opacity: 0.8; }
      .btn-editar { background-color: var(--primary-color, #2196f3); }
      .btn-guardar { background-color: var(--success-color, #4caf50); }
      .btn-cancelar { background-color: var(--secondary-text-color, #757575); }
    `;

    const card = document.createElement('ha-card');
    this.content = document.createElement('div');
    card.appendChild(this.content);
    this.shadowRoot.appendChild(style);
    this.shadowRoot.appendChild(card);
  }

  _renderMarkdownSeguro(texto) {
    const escapado = escapeHtml(texto);
    const aplicarNegrita = (s) => s.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');

    return escapado.split('\n').map((linea) => {
      const espaciosInicio = linea.match(/^ +/)?.[0].length || 0;
      const sangriaCss = espaciosInicio >= 2 ? ` style="padding-left: ${Math.min(espaciosInicio * 8, 48)}px;"` : '';
      const trim = linea.trim();

      if (trim === '') return '<div class="notas-md-spacer"></div>';
      if (trim.startsWith('# ')) {
        return '<div style="font-size: 14px; font-weight: bold; text-transform: uppercase; letter-spacing: 0.5px; color: var(--primary-text-color); border-bottom: 1px solid var(--divider-color); padding-bottom: 4px; margin: 16px 0 8px 0;">' + aplicarNegrita(trim.slice(2)) + '</div>';
      }
      if (trim.startsWith('## ')) {
        return '<div class="notas-md-h2">' + aplicarNegrita(trim.slice(3)) + '</div>';
      }
      if (trim.startsWith('### ')) {
        return '<div class="notas-md-h3">' + aplicarNegrita(trim.slice(4)) + '</div>';
      }
      if (trim.startsWith('&gt; ')) {
        return '<div class="notas-md-p" style="padding-left: 14px; color: var(--secondary-text-color); font-style: italic;">' + aplicarNegrita(trim.slice(5)) + '</div>';
      }
      if (trim.startsWith('* ') || trim.startsWith('- ')) {
        return '<div class="notas-md-li"' + sangriaCss + '>• ' + aplicarNegrita(trim.slice(2)) + '</div>';
      }
      return '<div class="notas-md-p"' + sangriaCss + '>' + aplicarNegrita(trim) + '</div>';
    }).join('');
  }

  updateCard() {
    if (!this._hass) return;
    const isEn = (this._hass.language || 'es').startsWith('en');

    const sensorFormula = this._hass.states['sensor.receta_en_el_obrador'];
    let recetaActiva = sensorFormula?.state || '';
    const recetaLimpia = recetaActiva.trim().toLowerCase();
    const esEmpirico = !recetaActiva || recetaLimpia === '---' || recetaLimpia === 'unknown' || recetaLimpia === 'none';

    if (esEmpirico) {
      recetaActiva = isEn ? 'EMPIRICAL METHOD !' : 'MÉTODO EMPÍRICO !';
    }

    const notasActuales = sensorFormula?.attributes?.notas ?? '';

    if (this._ultimaReceta !== null && this._ultimaReceta !== recetaActiva) {
      this._modoEdicion = false;
    }
    this._ultimaReceta = recetaActiva;

    if (!this._htmlInyectado) {
      const titleYaml = this.config && this.config.title
        ? `<div style="font-size: 24px; font-weight: normal; color: var(--primary-text-color); margin-bottom: 16px; padding: 4px 0 12px 0;">${escapeHtml(this.config.title)}</div>`
        : '';

      this.content.innerHTML = `
        ${titleYaml}
        <div class="notas-header">
          <span id="notas-receta-label"></span>
          <button class="btn-notas btn-editar" id="btn-editar-notas">✏️ ${isEn ? 'EDIT' : 'EDITAR'}</button>
        </div>
        <div id="notas-vista-lectura" class="notas-lectura"></div>
        <div id="notas-vista-edicion" style="display: none;">
          <textarea class="notas-textarea" id="textarea-notas" placeholder="${isEn ? 'Write step-by-step preparation, autolyse, folds, proofing and baking times...' : 'Escribe aquí el paso a paso de la elaboración, autólisis, pliegues, tiempos de levado y horneado...'}"></textarea>
          <div class="notas-acciones">
            <button class="btn-notas btn-cancelar" id="btn-cancelar-notas">${isEn ? 'CANCEL' : 'CANCELAR'}</button>
            <button class="btn-notas btn-guardar" id="btn-guardar-notas">💾 ${isEn ? 'SAVE' : 'GUARDAR'}</button>
          </div>
        </div>
      `;
      this._registrarEventos();
      this._htmlInyectado = true;
    }

    const lblReceta = this.shadowRoot.getElementById('notas-receta-label');
    if (lblReceta) {
      lblReceta.textContent = recetaActiva;
      lblReceta.className = esEmpirico ? 'notas-receta-vacia' : 'notas-receta-tag';
    }

    const vistaLectura = this.shadowRoot.getElementById('notas-vista-lectura');
    const vistaEdicion = this.shadowRoot.getElementById('notas-vista-edicion');
    const btnEditar = this.shadowRoot.getElementById('btn-editar-notas');
    const btnGuardar = this.shadowRoot.getElementById('btn-guardar-notas');

    if (this._modoEdicion) {
      if (vistaLectura) vistaLectura.style.display = 'none';
      if (vistaEdicion) vistaEdicion.style.display = 'block';
      if (btnEditar) btnEditar.style.display = 'none';
    } else {
      if (vistaLectura) {
        vistaLectura.style.display = 'block';
        if (notasActuales.trim() !== '') {
          vistaLectura.innerHTML = this._renderMarkdownSeguro(notasActuales);
          vistaLectura.classList.remove('notas-vacia-msg');
        } else {
          vistaLectura.textContent = isEn
            ? 'No preparation notes yet. Tap EDIT to write the recipe steps.'
            : 'Sin notas de elaboración todavía. Pulsa EDITAR para escribir el paso a paso.';
          vistaLectura.classList.add('notas-vacia-msg');
        }
      }
      if (vistaEdicion) vistaEdicion.style.display = 'none';
      if (btnEditar) btnEditar.style.display = 'inline-flex';
    }

    if (btnGuardar) {
      if (this._notifGuardado) {
        btnGuardar.textContent = isEn ? '¡SAVED!' : '¡GUARDADO!';
        btnGuardar.style.backgroundColor = '#2e7d32';
      } else {
        btnGuardar.textContent = `💾 ${isEn ? 'SAVE' : 'GUARDAR'}`;
        btnGuardar.style.backgroundColor = 'var(--success-color, #4caf50)';
      }
    }
  }

  _registrarEventos() {
    this.shadowRoot.getElementById('btn-editar-notas').addEventListener('click', () => {
      const sensorFormula = this._hass.states['sensor.receta_en_el_obrador'];
      const notasActuales = sensorFormula?.attributes?.notas ?? '';
      const textarea = this.shadowRoot.getElementById('textarea-notas');
      if (textarea) textarea.value = notasActuales;
      this._modoEdicion = true;
      this.updateCard();
      setTimeout(() => textarea?.focus(), 50);
    });

    this.shadowRoot.getElementById('btn-cancelar-notas').addEventListener('click', () => {
      this._modoEdicion = false;
      this.updateCard();
    });

    this.shadowRoot.getElementById('btn-guardar-notas').addEventListener('click', () => {
      const textarea = this.shadowRoot.getElementById('textarea-notas');
      const texto = textarea ? textarea.value : '';
      this._hass.callService('porcentaje_panadero', 'guardar_notas', { notas: texto });
      this._modoEdicion = false;
      this._notifGuardado = true;
      this.updateCard();
      setTimeout(() => {
        this._notifGuardado = false;
        this.updateCard();
      }, 2500);
    });
  }

  getCardSize() { return 6; }
  getGridOptions() { return { columns: 12, min_columns: 6 }; }
}
if (!customElements.get('porcentaje-panadero-notas-card')) {
  customElements.define('porcentaje-panadero-notas-card', PorcentajePanaderoNotasCard);
}



// PorcentajePanaderoExpanderCard

const PP_EXPANDER_PRESETS = {
  'custom:porcentaje-panadero-formula-card': {
    title_es: 'FÓRMULA',
    title_en: 'FORMULA',
    icon: 'mdi:file-document-edit',
    icon_color: 'var(--success-color, #4caf50)'
  },
  'custom:porcentaje-panadero-calculadora-card': {
    title_es: 'CALCULADORA PORCENTAJE PANADERO',
    title_en: "BAKER'S PERCENTAGE CALCULATOR",
    icon: 'mdi:calculator',
    icon_color: 'var(--success-color, #4caf50)'
  },
  'custom:porcentaje-panadero-control-termico-card': {
    title_es: 'CONTROL TÉRMICO',
    title_en: 'THERMAL CONTROL',
    icon: 'mdi:thermometer',
    icon_color: 'var(--error-color, #db4437)'
  },
  'custom:porcentaje-panadero-info-card': {
    title_es: 'CÁLCULO RÁPIDO / RESUMEN / TEMPORIZADOR',
    title_en: 'QUICK CALC / SUMMARY / TIMER',
    icon: 'mdi:information',
    icon_color: 'var(--primary-text-color)'
  },
  'custom:porcentaje-panadero-control-panel-card': {
    title_es: 'PANEL DE CONTROL',
    title_en: 'CONTROL PANEL',
    icon: 'mdi:view-dashboard-edit',
    icon_color: null
  },
  'custom:porcentaje-panadero-notas-card': {
    title_es: 'ELABORACIÓN / NOTAS',
    title_en: 'PREPARATION / NOTES',
    icon: 'mdi:book-open-page-variant-outline',
    icon_color: '#ff9800'
  }
};

const PP_ICON_COLORS = [
  { value: '', label_es: 'Color del estado (predet.)', label_en: 'State color (default)', dot: 'conic-gradient(from 0deg, #ff9800, #4caf50, #2196f3, #e91e63, #ff9800)' },
  { value: 'none', label_es: 'Sin color', label_en: 'No color', dot: 'transparent', border: true },
  { value: 'var(--primary-color)', label_es: 'Primario', label_en: 'Primary', dot: 'var(--primary-color)' },
  { value: 'var(--accent-color)', label_es: 'Acento', label_en: 'Accent', dot: 'var(--accent-color)' },
  { value: '#f44336', label_es: 'Rojo', label_en: 'Red', dot: '#f44336' },
  { value: '#e91e63', label_es: 'Rosa', label_en: 'Pink', dot: '#e91e63' },
  { value: '#9c27b0', label_es: 'Morado', label_en: 'Purple', dot: '#9c27b0' },
  { value: '#673ab7', label_es: 'Morado oscuro', label_en: 'Deep purple', dot: '#673ab7' },
  { value: '#3f51b5', label_es: 'Añil', label_en: 'Indigo', dot: '#3f51b5' },
  { value: '#2196f3', label_es: 'Azul', label_en: 'Blue', dot: '#2196f3' },
  { value: '#03a9f4', label_es: 'Azul claro', label_en: 'Light blue', dot: '#03a9f4' },
  { value: '#00bcd4', label_es: 'Cian', label_en: 'Cyan', dot: '#00bcd4' },
  { value: '#009688', label_es: 'Verde azulado', label_en: 'Teal', dot: '#009688' },
  { value: '#4caf50', label_es: 'Verde', label_en: 'Green', dot: '#4caf50' },
  { value: '#8bc34a', label_es: 'Verde claro', label_en: 'Light green', dot: '#8bc34a' },
  { value: '#cddc39', label_es: 'Lima', label_en: 'Lime', dot: '#cddc39' },
  { value: '#ffeb3b', label_es: 'Amarillo', label_en: 'Yellow', dot: '#ffeb3b' },
  { value: '#ffc107', label_es: 'Ámbar', label_en: 'Amber', dot: '#ffc107' },
  { value: '#ff9800', label_es: 'Naranja', label_en: 'Orange', dot: '#ff9800' },
  { value: '#ff5722', label_es: 'Naranja oscuro', label_en: 'Deep orange', dot: '#ff5722' },
  { value: '#795548', label_es: 'Marrón', label_en: 'Brown', dot: '#795548' },
  { value: '#bdbdbd', label_es: 'Gris claro', label_en: 'Light grey', dot: '#bdbdbd' },
  { value: '#9e9e9e', label_es: 'Gris', label_en: 'Grey', dot: '#9e9e9e' },
  { value: '#616161', label_es: 'Gris oscuro', label_en: 'Dark grey', dot: '#616161' },
  { value: '#607d8b', label_es: 'Gris azulado', label_en: 'Blue grey', dot: '#607d8b' },
  { value: '#000000', label_es: 'Negro', label_en: 'Black', dot: '#000000' },
  { value: '#ffffff', label_es: 'Blanco', label_en: 'White', dot: '#ffffff' }
];

class PorcentajePanaderoExpanderCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._config = null;
    this._hass = null;
    this._open = false;
    this._childCard = null;
    this._initialized = false;
    this._editMode = false;
  }

  setConfig(config) {
    const cfg = config || {};
    const cardType = cfg.card_type || 'custom:porcentaje-panadero-formula-card';
    const hasCustomTitle = Boolean((cfg.title || '').trim() !== '' || cfg.title_mode === 'custom');
    this._config = {
      card_type: cardType,
      expanded: Boolean(cfg.expanded ?? false),
      show_arrow: Boolean(cfg.show_arrow ?? false),
      title_mode: cfg.title_mode || (hasCustomTitle ? 'custom' : 'auto'),
      title: cfg.title ?? '',
      icon: cfg.icon ?? '',
      icon_size: cfg.icon_size ?? '',
      icon_color: cfg.icon_color ?? ''
    };
    this._open = this._config.expanded;
    this._initialized = false;
    this._childCard = null;
    if (this._hass) this._initCard();
  }

  set hass(hass) {
    this._hass = hass;
    if (this._childCard) {
      try { this._childCard.hass = hass; } catch (e) {}
    }
    if (!this._initialized && this._config) {
      this._initCard();
    } else if (this._initialized && this._config?.card_type === 'custom:porcentaje-panadero-notas-card') {
      const iconEl = this.shadowRoot?.querySelector('.pp-exp-icon');
      if (iconEl) {
        const preset = this._getPreset();
        const customColor = (this._config.icon_color || '').trim();
        const colorActivo = customColor === 'none'
          ? 'var(--secondary-text-color)'
          : (customColor !== '' ? customColor : (preset.icon_color || 'var(--state-icon-color, var(--primary-color))'));
        const notas = hass.states['sensor.receta_en_el_obrador']?.attributes?.notas ?? '';
        iconEl.style.color = notas.trim() !== '' ? colorActivo : 'var(--primary-text-color)';
      }
    }
  }

  set editMode(val) {
    this._editMode = Boolean(val);
    this._syncState();
  }

  connectedCallback() {
    let el = this;
    while (el) {
      if (el.editMode === true || el.hasAttribute?.('edit-mode') || el.classList?.contains('edit-mode')) {
        this._editMode = true;
        break;
      }
      el = el.parentElement || el.getRootNode?.()?.host;
    }
    if (!this._initialized && this._config && this._hass) {
      this._initCard();
    } else {
      this._syncState();
    }
  }

  _getPreset() {
    return PP_EXPANDER_PRESETS[this._config?.card_type] || PP_EXPANDER_PRESETS['custom:porcentaje-panadero-formula-card'];
  }

  _initCard() {
    if (!this._config || !this._hass) return;
    try {
      const isEn = (this._hass.language || 'es').startsWith('en');
      const preset = this._getPreset();

      const customTitle = (this._config.title || '').trim();
      const useCustomTitle = this._config.title_mode === 'custom' && customTitle !== '';
      const title = useCustomTitle ? customTitle : (isEn ? preset.title_en : preset.title_es);

      const customIcon = (this._config.icon || '').trim();
      const icon = customIcon !== '' ? customIcon : preset.icon;

      const customColor = (this._config.icon_color || '').trim();
      const iconColor = customColor === 'none'
        ? 'var(--secondary-text-color)'
        : (customColor !== '' ? customColor : (preset.icon_color || 'var(--state-icon-color, var(--primary-color))'));

      const iconSizeNum = parseInt(this._config.icon_size, 10);
      const iconSizeCss = !isNaN(iconSizeNum) && iconSizeNum > 0 ? `--mdc-icon-size: ${iconSizeNum}px;` : '';

      let finalIconColor = iconColor;
      if (this._config.card_type === 'custom:porcentaje-panadero-notas-card') {
        const notas = this._hass.states['sensor.receta_en_el_obrador']?.attributes?.notas ?? '';
        finalIconColor = notas.trim() !== '' ? iconColor : 'var(--primary-text-color)';
      }

      const alwaysOpen = Boolean(this._config.expanded);
      const showArrow = Boolean(this._config.show_arrow) && !alwaysOpen;

      const tag = this._config.card_type.startsWith('custom:')
        ? this._config.card_type.slice(7)
        : 'hui-' + this._config.card_type + '-card';

      const child = document.createElement(tag);
      if (typeof child.setConfig === 'function') {
        child.setConfig({ type: this._config.card_type });
      }
      child.hass = this._hass;
      this._childCard = child;

      const style = document.createElement('style');
      style.textContent = [
        ':host { display: block; width: 100%; }',
        'ha-card { overflow: hidden; box-shadow: none !important; }',
        '.pp-exp-header { display: flex; align-items: center; min-height: 80px; padding: 12px 16px; gap: 12px; cursor: ' + (alwaysOpen ? 'default' : 'pointer') + '; user-select: none; -webkit-user-select: none; -webkit-tap-highlight-color: transparent; box-sizing: border-box; }',
        '.pp-exp-icon { display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; color: ' + finalIconColor + '; ' + iconSizeCss + ' }',
        '.pp-exp-title { flex: 1; font-size: 14px; font-weight: 500; line-height: 1.25; color: var(--primary-text-color); text-transform: uppercase; }',
        '.pp-exp-chevron { display: inline-flex; align-items: center; justify-content: center; flex-shrink: 0; color: var(--secondary-text-color); transition: transform 0.24s cubic-bezier(0.2, 0, 0, 1); }',
        '.pp-exp-chevron.open { transform: rotate(180deg); }',
        '.pp-exp-content { display: grid; grid-template-rows: 0fr; transition: grid-template-rows 0.24s cubic-bezier(0.2, 0, 0, 1); }',
        '.pp-exp-content.open { grid-template-rows: 1fr; }',
        '.pp-exp-inner { min-height: 0; overflow: hidden; }',
        '.pp-exp-slot > * { display: block; width: 100%; --ha-card-background: transparent; --card-background-color: transparent; --ha-card-border-width: 0px; --ha-card-border-radius: 0px; --ha-card-box-shadow: none; }'
      ].join('\n');

      this.shadowRoot.innerHTML = '';
      this.shadowRoot.appendChild(style);

      const arrowHtml = showArrow
        ? '<ha-icon class="pp-exp-chevron" id="pp-chevron" icon="mdi:chevron-down"></ha-icon>'
        : '';

      const card = document.createElement('ha-card');
      card.innerHTML = [
        '<div class="pp-exp-header" id="pp-header">',
        '  <ha-icon class="pp-exp-icon" icon="' + escapeHtml(icon) + '"></ha-icon>',
        '  <span class="pp-exp-title">' + escapeHtml(title) + '</span>',
        arrowHtml,
        '</div>',
        '<div class="pp-exp-content" id="pp-content">',
        '  <div class="pp-exp-inner">',
        '    <div class="pp-exp-slot" id="pp-slot"></div>',
        '  </div>',
        '</div>'
      ].join('');

      this.shadowRoot.appendChild(card);

      const slot = this.shadowRoot.getElementById('pp-slot');
      slot.appendChild(child);

      const stripChildCardBorder = () => {
        const innerHaCard = child.shadowRoot?.querySelector('ha-card');
        if (innerHaCard) {
          innerHaCard.style.setProperty('background', 'transparent', 'important');
          innerHaCard.style.setProperty('border', 'none', 'important');
          innerHaCard.style.setProperty('box-shadow', 'none', 'important');
          innerHaCard.style.setProperty('padding-top', '0px', 'important');
        }
      };
      requestAnimationFrame(stripChildCardBorder);
      setTimeout(stripChildCardBorder, 100);

      if (!alwaysOpen) {
        this.shadowRoot.getElementById('pp-header').addEventListener('click', () => {
          this._open = !this._open;
          this._syncState();
        });
      }

      this._initialized = true;
      this._syncState();
    } catch (err) {
      console.error('Error inicializando PorcentajePanaderoExpanderCard:', err);
    }
  }

  _syncState() {
    const isOpen = this._editMode || this._open;
    const content = this.shadowRoot?.getElementById('pp-content');
    const chevron = this.shadowRoot?.getElementById('pp-chevron');
    if (content) content.classList.toggle('open', isOpen);
    if (chevron) chevron.classList.toggle('open', isOpen);
  }

  getCardSize() {
    if (!this._open && !this._editMode) return 2;
    return 1 + (typeof this._childCard?.getCardSize === 'function' ? this._childCard.getCardSize() : 6);
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6 };
  }

  static getConfigElement() {
    return document.createElement('porcentaje-panadero-expander-card-editor');
  }

  static getStubConfig() {
    return {
      card_type: 'custom:porcentaje-panadero-formula-card',
      expanded: false,
      show_arrow: false
    };
  }
}

class PorcentajePanaderoExpanderCardEditor extends HTMLElement {
  constructor() {
    super();
    this._config = {};
    this._hass = null;
    this._rendered = false;
  }

  setConfig(config) {
    this._config = { ...(config || {}) };
    if (!this._rendered) {
      this._render();
      this._rendered = true;
    } else {
      this._syncValues();
    }
  }

  set hass(hass) {
    this._hass = hass;
    if (!this._rendered && this._config) {
      this._render();
      this._rendered = true;
    }
    const iconPicker = this.querySelector('#pp-exp-icon');
    if (iconPicker) {
      iconPicker.hass = hass;
    }
  }

  async _ensureIconPickerLoaded() {
    if (customElements.get('ha-icon-picker')) return;
    try {
      if (window.loadCardHelpers) {
        const helpers = await window.loadCardHelpers();
        if (helpers && helpers.createCardElement) {
          const dummy = await helpers.createCardElement({ type: 'button', entity: '' });
          if (dummy && dummy.constructor && dummy.constructor.getConfigElement) {
            await dummy.constructor.getConfigElement();
          }
        }
      }
    } catch (e) {}
  }

  _render() {
    this._ensureIconPickerLoaded();

    const isEn = (this._hass?.language || 'es').startsWith('en');
    const currentType = this._config.card_type || 'custom:porcentaje-panadero-formula-card';
    const currentTitle = this._config.title ?? '';
    const titleMode = this._config.title_mode || (currentTitle.trim() !== '' ? 'custom' : 'auto');
    const currentIcon = this._config.icon ?? '';
    const currentIconSize = this._config.icon_size ?? '';
    const currentIconColor = this._config.icon_color ?? '';
    const isExpanded = Boolean(this._config.expanded ?? false);
    const showArrow = Boolean(this._config.show_arrow ?? false);
    const presetIcon = (PP_EXPANDER_PRESETS[currentType] || PP_EXPANDER_PRESETS['custom:porcentaje-panadero-formula-card']).icon;

    const infoDesc = isEn
      ? 'If you do not want to use this container as a collapsible card, you can enable "Always open" to display it as a single standard card.'
      : 'Si no quieres usar este contenedor como desplegable, puedes activar "Siempre abierta", de este modo la verás como si fuera una tarjeta única.';

    this.innerHTML = '';

    const style = document.createElement('style');
    style.textContent = `
      .pp-ed-wrap { display: flex; flex-direction: column; gap: 16px; padding: 8px 0; }
      .pp-ed-block { display: flex; flex-direction: column; gap: 8px; }
      .pp-ed-label { font-size: 14px; font-weight: 500; color: var(--primary-text-color); }
      .pp-ed-select { width: 100%; height: 48px; padding: 0 12px; border-radius: 8px; border: 1px solid var(--divider-color); background: var(--secondary-background-color); color: var(--primary-text-color); font-size: 14px; font-weight: 500; box-sizing: border-box; }
      .pp-ed-name-header { display: flex; align-items: center; justify-content: space-between; gap: 8px; }
      .pp-ed-seg { display: inline-flex; background: var(--secondary-background-color); border: 1px solid var(--divider-color); border-radius: 999px; padding: 2px; }
      .pp-ed-seg-btn { border: none; background: transparent; color: var(--secondary-text-color); font-size: 13px; font-weight: 600; padding: 6px 14px; border-radius: 999px; cursor: pointer; transition: all 0.15s ease; }
      .pp-ed-seg-btn.active { background: var(--accent-color, #ff9800); color: #fff; }
      .pp-ha-field { position: relative; display: flex; flex-direction: column; justify-content: flex-end; width: 100%; height: 56px; padding: 20px 38px 7px 16px; border-radius: 4px 4px 0 0; border-bottom: 1px solid var(--mdc-text-field-idle-line-color, rgba(255,255,255,0.42)); background: var(--mdc-text-field-fill-color, rgba(255,255,255,0.12)); box-sizing: border-box; }
      .pp-ha-field:hover { border-bottom-color: var(--primary-text-color); }
      .pp-ha-field:focus-within { border-bottom: 2px solid var(--primary-color); padding-bottom: 6px; }
      .pp-ha-field-lbl { position: absolute; top: 8px; left: 16px; font-size: 12px; line-height: 16px; color: var(--mdc-text-field-label-ink-color, var(--secondary-text-color)); pointer-events: none; }
      .pp-ha-field-inp { width: 100%; height: 24px; line-height: 24px; border: none; outline: none; background: transparent; color: var(--mdc-text-field-ink-color, var(--primary-text-color)); font-family: inherit; font-size: 16px; padding: 0; margin: 0; box-sizing: border-box; }
      .pp-ha-field-inp::-webkit-outer-spin-button,
      .pp-ha-field-inp::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
      .pp-ha-field-inp[type=number] { -moz-appearance: textfield; }
      .pp-ha-field-clear { position: absolute; right: 10px; top: 50%; transform: translateY(-50%); width: 28px; height: 28px; border: none; border-radius: 50%; background: transparent; color: var(--secondary-text-color); cursor: pointer; display: none; align-items: center; justify-content: center; padding: 0; z-index: 2; --mdc-icon-size: 24px; }
      .pp-ha-field-clear:hover { color: var(--primary-text-color); background: rgba(128,128,128,0.15); }
      .pp-size-box .pp-ha-field-clear { right: 54px; }
      .pp-size-spin { position: absolute; right: 34px; top: 50%; transform: translateY(-50%); display: flex; flex-direction: column; gap: 2px; }
      .pp-size-spin-btn { border: none; background: transparent; color: var(--secondary-text-color); font-size: 9px; line-height: 9px; padding: 1px 3px; cursor: pointer; }
      .pp-size-spin-btn:hover { color: var(--primary-text-color); }
      .pp-ha-field-suffix { position: absolute; right: 14px; top: 50%; transform: translateY(-50%); font-size: 14px; color: var(--secondary-text-color); pointer-events: none; }
      .pp-ed-grid-2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; align-items: stretch; }
      ha-icon-picker { width: 100%; height: 56px; display: block; min-width: 0; }
      .pp-color-picker { position: relative; width: 100%; }
      .pp-color-trigger { width: 100%; height: 56px; padding: 20px 64px 7px 16px; border: none; border-radius: 4px 4px 0 0; border-bottom: 1px solid var(--mdc-text-field-idle-line-color, rgba(255,255,255,0.42)); background: var(--mdc-text-field-fill-color, rgba(255,255,255,0.12)); color: var(--mdc-text-field-ink-color, var(--primary-text-color)); font-family: inherit; font-size: 16px; line-height: 24px; display: flex; align-items: flex-end; gap: 10px; cursor: pointer; box-sizing: border-box; text-align: left; }
      .pp-color-trigger:hover { border-bottom-color: var(--primary-text-color); }
      .pp-color-arrow { position: absolute; top: 50%; transform: translateY(-50%); right: 12px; color: var(--secondary-text-color); pointer-events: none; --mdc-icon-size: 20px; display: inline-flex; align-items: center; }
      .pp-color-picker .pp-ha-field-clear { right: 36px; }
      .pp-color-dot { width: 18px; height: 18px; margin-bottom: 3px; border-radius: 50%; flex-shrink: 0; display: inline-block; box-sizing: border-box; }
      .pp-color-menu { position: absolute; top: 58px; left: 0; right: 0; max-height: 250px; overflow-y: auto; background: var(--card-background-color, #1c1c1c); border: 1px solid var(--divider-color); border-radius: 8px; box-shadow: 0 6px 20px rgba(0,0,0,0.45); z-index: 999; padding: 6px; display: none; flex-direction: column; gap: 2px; }
      .pp-color-menu.open { display: flex; }
      .pp-color-item { display: flex; align-items: center; gap: 10px; padding: 9px 10px; border-radius: 6px; cursor: pointer; font-size: 14px; color: var(--primary-text-color); }
      .pp-color-item:hover { background: rgba(255,255,255,0.08); }
      .pp-color-item.selected { background: rgba(255, 152, 0, 0.16); font-weight: 600; }
      .pp-ed-switch-row { display: flex; align-items: center; justify-content: space-between; padding: 4px 0; }
      .pp-ed-info { margin-top: 4px; padding: 12px 14px; border-radius: 10px; border: 1px solid var(--divider-color); background: var(--secondary-background-color, rgba(255,255,255,0.03)); display: flex; align-items: flex-start; gap: 8px; font-size: 12px; color: var(--secondary-text-color); line-height: 1.4; }
    `;

    this.appendChild(style);

    const el = (tag, cls, text) => {
      const node = document.createElement(tag);
      if (cls) node.className = cls;
      if (text !== undefined) node.textContent = text;
      return node;
    };

    const crearBotonCerrar = (id, title) => {
      const btn = el('button', 'pp-ha-field-clear');
      btn.type = 'button';
      btn.id = id;
      btn.title = title;
      const ic = document.createElement('ha-icon');
      ic.setAttribute('icon', 'mdi:close');
      btn.appendChild(ic);
      return btn;
    };

    const wrap = el('div', 'pp-ed-wrap');

    const bCard = el('div', 'pp-ed-block');
    bCard.appendChild(el('label', 'pp-ed-label', isEn ? 'Select Baker Percentage card' : 'Selecciona la tarjeta de Porcentaje Panadero'));
    const selCard = el('select', 'pp-ed-select');
    selCard.id = 'pp-exp-select';
    Object.keys(PP_EXPANDER_PRESETS).forEach((typeKey) => {
      const preset = PP_EXPANDER_PRESETS[typeKey];
      const opt = el('option', null, isEn ? preset.title_en : preset.title_es);
      opt.value = typeKey;
      if (typeKey === currentType) opt.selected = true;
      selCard.appendChild(opt);
    });
    bCard.appendChild(selCard);
    wrap.appendChild(bCard);

    const bName = el('div', 'pp-ed-block');
    const nameHeader = el('div', 'pp-ed-name-header');
    nameHeader.appendChild(el('label', 'pp-ed-label', isEn ? 'Name' : 'Nombre'));
    const seg = el('div', 'pp-ed-seg');
    const btnAuto = el('button', 'pp-ed-seg-btn' + (titleMode === 'auto' ? ' active' : ''), isEn ? 'Automatic' : 'Automático');
    btnAuto.type = 'button';
    btnAuto.id = 'pp-mode-auto';
    const btnCustom = el('button', 'pp-ed-seg-btn' + (titleMode === 'custom' ? ' active' : ''), isEn ? 'Custom' : 'Personalizado');
    btnCustom.type = 'button';
    btnCustom.id = 'pp-mode-custom';
    seg.append(btnAuto, btnCustom);
    nameHeader.appendChild(seg);
    bName.appendChild(nameHeader);

    const customBox = el('div', 'pp-ha-field');
    customBox.id = 'pp-custom-title-box';
    customBox.style.display = titleMode === 'custom' ? 'flex' : 'none';
    customBox.appendChild(el('span', 'pp-ha-field-lbl', isEn ? 'Custom title' : 'Nombre personalizado'));
    const inpTitle = el('input', 'pp-ha-field-inp');
    inpTitle.type = 'text';
    inpTitle.id = 'pp-exp-title';
    inpTitle.placeholder = isEn ? 'Enter custom title...' : 'Escribe el nombre...';
    inpTitle.value = currentTitle;
    const btnClearTitle = crearBotonCerrar('pp-clear-title', isEn ? 'Clear' : 'Borrar');
    btnClearTitle.style.display = currentTitle.trim() !== '' ? 'inline-flex' : 'none';
    customBox.append(inpTitle, btnClearTitle);
    bName.appendChild(customBox);
    wrap.appendChild(bName);

    const grid2 = el('div', 'pp-ed-grid-2');

    const inpIcon = document.createElement('ha-icon-picker');
    inpIcon.id = 'pp-exp-icon';
    inpIcon.label = isEn ? 'Icon' : 'Icono';
    inpIcon.hass = this._hass;
    inpIcon.value = currentIcon;
    inpIcon.placeholder = presetIcon;

    const sizeBox = el('div', 'pp-ha-field pp-size-box');
    sizeBox.style.paddingRight = '84px';
    sizeBox.appendChild(el('span', 'pp-ha-field-lbl', isEn ? 'Icon size' : 'Tamaño del icono'));
    const inpSize = el('input', 'pp-ha-field-inp');
    inpSize.type = 'number';
    inpSize.id = 'pp-exp-icon-size';
    inpSize.min = '12';
    inpSize.max = '64';
    inpSize.placeholder = '24';
    inpSize.value = currentIconSize !== '' ? String(currentIconSize) : '';

    const btnClearSize = crearBotonCerrar('pp-clear-size', isEn ? 'Reset size' : 'Tamaño por defecto');
    btnClearSize.style.display = String(currentIconSize).trim() !== '' ? 'inline-flex' : 'none';

    const spinBox = el('div', 'pp-size-spin');
    const btnUp = el('button', 'pp-size-spin-btn', '▲');
    btnUp.type = 'button';
    const btnDown = el('button', 'pp-size-spin-btn', '▼');
    btnDown.type = 'button';
    spinBox.append(btnUp, btnDown);

    const ajustarTamano = (delta) => {
      const actual = parseInt(inpSize.value, 10);
      const base = isNaN(actual) ? 24 : actual;
      const nuevo = Math.min(64, Math.max(12, base + delta));
      inpSize.value = String(nuevo);
      inpSize.dispatchEvent(new Event('input'));
    };
    btnUp.addEventListener('click', () => ajustarTamano(1));
    btnDown.addEventListener('click', () => ajustarTamano(-1));

    const sizeUnit = el('span', 'pp-ha-field-suffix', 'px');
    sizeBox.append(inpSize, btnClearSize, spinBox, sizeUnit);

    grid2.append(inpIcon, sizeBox);
    wrap.appendChild(grid2);
	
    const colorPicker = el('div', 'pp-color-picker');
    colorPicker.id = 'pp-color-picker';
    const colorTrigger = el('button', 'pp-color-trigger');
    colorTrigger.type = 'button';
    colorTrigger.id = 'pp-color-trigger';
    colorTrigger.appendChild(el('span', 'pp-ha-field-lbl', isEn ? 'Color' : 'Color'));

    const activeColor = this._getColorObj(currentIconColor, isEn);
    const activeDot = el('span', 'pp-color-dot');
    activeDot.id = 'pp-active-color-dot';
    activeDot.style.background = activeColor.border ? 'transparent' : activeColor.dot;
    activeDot.style.border = activeColor.border ? '1.5px solid var(--secondary-text-color)' : '1px solid rgba(128,128,128,0.3)';
    const activeLabel = el('span', null, activeColor.label);
    activeLabel.id = 'pp-active-color-label';
    colorTrigger.append(activeDot, activeLabel);

    const colorArrow = document.createElement('ha-icon');
    colorArrow.className = 'pp-color-arrow';
    colorArrow.setAttribute('icon', 'mdi:menu-down');

    const btnClearColor = crearBotonCerrar('pp-clear-color', isEn ? 'Default color' : 'Color por defecto');
    btnClearColor.style.display = currentIconColor !== '' ? 'inline-flex' : 'none';

    const colorMenu = el('div', 'pp-color-menu');
    colorMenu.id = 'pp-color-menu';
    PP_ICON_COLORS.forEach((c) => {
      const item = el('div', 'pp-color-item' + (c.value === currentIconColor ? ' selected' : ''));
      item.dataset.value = c.value;
      const dot = el('span', 'pp-color-dot');
      dot.style.background = c.border ? 'transparent' : c.dot;
      dot.style.border = c.border ? '1.5px solid var(--secondary-text-color)' : '1px solid rgba(128,128,128,0.3)';
      item.append(dot, el('span', null, isEn ? c.label_en : c.label_es));
      colorMenu.appendChild(item);
    });

    colorPicker.append(colorTrigger, colorArrow, btnClearColor, colorMenu);
    wrap.appendChild(colorPicker);

    const rowArrow = el('div', 'pp-ed-switch-row');
    rowArrow.appendChild(el('label', 'pp-ed-label', isEn ? 'Show dropdown arrow' : 'Mostrar flecha desplegable'));
    const swArrow = document.createElement('ha-switch');
    swArrow.id = 'pp-exp-arrow';
    swArrow.checked = showArrow;
    rowArrow.appendChild(swArrow);
    wrap.appendChild(rowArrow);

    const rowExp = el('div', 'pp-ed-switch-row');
    rowExp.appendChild(el('label', 'pp-ed-label', isEn ? 'Always open' : 'Siempre abierta'));
    const swExp = document.createElement('ha-switch');
    swExp.id = 'pp-exp-expanded';
    swExp.checked = isExpanded;
    rowExp.appendChild(swExp);
    wrap.appendChild(rowExp);

    const infoBox = el('div', 'pp-ed-info');
    const infoIcon = document.createElement('ha-icon');
    infoIcon.setAttribute('icon', 'mdi:information-outline');
    infoIcon.style.cssText = '--mdc-icon-size: 18px; color: var(--primary-color); flex-shrink: 0; margin-top: 1px;';
    infoBox.append(infoIcon, el('span', null, infoDesc));
    wrap.appendChild(infoBox);

    this.appendChild(wrap);

    const igualarTonoCampos = () => {
      const buscarFondo = (root) => {
        if (!root) return null;
        for (const nodo of root.querySelectorAll('*')) {
          const bg = getComputedStyle(nodo).backgroundColor;
          if (bg && bg !== 'rgba(0, 0, 0, 0)' && bg !== 'transparent') return bg;
          if (nodo.shadowRoot) {
            const sub = buscarFondo(nodo.shadowRoot);
            if (sub) return sub;
          }
        }
        return null;
      };
      const bgReal = buscarFondo(inpIcon.shadowRoot);
      if (bgReal) {
        [customBox, sizeBox, colorTrigger].forEach((elBox) => {
          elBox.style.setProperty('background-color', bgReal, 'important');
        });
      }
    };
    setTimeout(igualarTonoCampos, 100);
    setTimeout(igualarTonoCampos, 350);

    inpIcon.addEventListener('value-changed', (e) => {
      const val = (e.detail?.value || '').trim();
      this._config = { ...this._config };
      if (val !== '') this._config.icon = val;
      else delete this._config.icon;
      this._fireChanged();
    });

    btnAuto.addEventListener('click', () => {
      btnAuto.classList.add('active');
      btnCustom.classList.remove('active');
      customBox.style.display = 'none';
      btnClearTitle.style.display = 'none';
      this._config = { ...this._config, title_mode: 'auto' };
      delete this._config.title;
      this._fireChanged();
    });

    btnCustom.addEventListener('click', () => {
      btnCustom.classList.add('active');
      btnAuto.classList.remove('active');
      customBox.style.display = 'flex';
      btnClearTitle.style.display = inpTitle.value.trim() !== '' ? 'inline-flex' : 'none';
      this._config = { ...this._config, title_mode: 'custom' };
      this._fireChanged();
      setTimeout(() => inpTitle.focus(), 30);
    });

    btnClearTitle.addEventListener('click', () => {
      inpTitle.value = '';
      btnClearTitle.style.display = 'none';
      inpTitle.focus();
      this._config = { ...this._config, title_mode: 'custom' };
      delete this._config.title;
      this._fireChanged();
    });

    inpTitle.addEventListener('input', (e) => {
      const val = e.target.value;
      btnClearTitle.style.display = val.trim() !== '' ? 'inline-flex' : 'none';
      this._config = { ...this._config, title_mode: 'custom' };
      if (val.trim() !== '') this._config.title = val;
      else delete this._config.title;
      this._fireChanged();
    });

    btnClearSize.addEventListener('click', () => {
      inpSize.value = '';
      btnClearSize.style.display = 'none';
      this._config = { ...this._config };
      delete this._config.icon_size;
      this._fireChanged();
    });

    inpSize.addEventListener('input', (e) => {
      const val = String(e.target.value ?? '').trim();
      btnClearSize.style.display = (val !== '' && !isNaN(parseInt(val, 10))) ? 'inline-flex' : 'none';
      this._config = { ...this._config };
      if (val !== '' && !isNaN(parseInt(val, 10))) {
        this._config.icon_size = parseInt(val, 10);
      } else {
        delete this._config.icon_size;
      }
      this._fireChanged();
    });

    const aplicarColorSeleccionado = (val) => {
      this._config = { ...this._config };
      if (val !== '') this._config.icon_color = val;
      else delete this._config.icon_color;
      btnClearColor.style.display = val !== '' ? 'inline-flex' : 'none';
      const cObj = this._getColorObj(val, isEn);
      activeDot.style.background = cObj.border ? 'transparent' : cObj.dot;
      activeDot.style.border = cObj.border ? '1.5px solid var(--secondary-text-color)' : '1px solid rgba(128,128,128,0.3)';
      activeLabel.textContent = cObj.label;
      this.querySelectorAll('.pp-color-item').forEach((item) => {
        item.classList.toggle('selected', item.dataset.value === val);
      });
      colorMenu.classList.remove('open');
      this._fireChanged();
    };

    colorTrigger.addEventListener('click', (e) => {
      e.stopPropagation();
      colorMenu.classList.toggle('open');
    });

    this.querySelectorAll('.pp-color-item').forEach((item) => {
      item.addEventListener('click', (e) => {
        e.stopPropagation();
        aplicarColorSeleccionado(item.dataset.value);
      });
    });

    btnClearColor.addEventListener('click', (e) => {
      e.stopPropagation();
      aplicarColorSeleccionado('');
    });

    document.addEventListener('click', (e) => {
      if (!this.contains(e.target)) colorMenu.classList.remove('open');
    });

    selCard.addEventListener('change', (e) => {
      const newType = e.target.value;
      this._config = { ...this._config, card_type: newType };
      delete this._config.cards;
      const pIcon = (PP_EXPANDER_PRESETS[newType] || PP_EXPANDER_PRESETS['custom:porcentaje-panadero-formula-card']).icon;
      inpIcon.placeholder = pIcon;
      this._fireChanged();
    });

    swArrow.addEventListener('change', (e) => {
      this._config = { ...this._config, show_arrow: e.target.checked };
      this._fireChanged();
    });

    swExp.addEventListener('change', (e) => {
      this._config = { ...this._config, expanded: e.target.checked };
      this._fireChanged();
    });
  }

  _getColorObj(val, isEn) {
    const found = PP_ICON_COLORS.find((c) => c.value === val) || PP_ICON_COLORS[0];
    return {
      value: found.value,
      label: isEn ? found.label_en : found.label_es,
      dot: found.dot,
      border: Boolean(found.border)
    };
  }

  _syncValues() {
    const isEn = (this._hass?.language || 'es').startsWith('en');
    const sel = this.querySelector('#pp-exp-select');
    const inpTitle = this.querySelector('#pp-exp-title');
    const customBox = this.querySelector('#pp-custom-title-box');
    const btnAuto = this.querySelector('#pp-mode-auto');
    const btnCustom = this.querySelector('#pp-mode-custom');
    const inpIcon = this.querySelector('#pp-exp-icon');
    const inpSize = this.querySelector('#pp-exp-icon-size');
    const swArrow = this.querySelector('#pp-exp-arrow');
    const swExp = this.querySelector('#pp-exp-expanded');

    const currentType = this._config.card_type || 'custom:porcentaje-panadero-formula-card';
    const pIcon = (PP_EXPANDER_PRESETS[currentType] || PP_EXPANDER_PRESETS['custom:porcentaje-panadero-formula-card']).icon;

    const titleMode = this._config.title_mode || ((this._config.title || '').trim() !== '' ? 'custom' : 'auto');
    if (btnAuto) btnAuto.classList.toggle('active', titleMode === 'auto');
    if (btnCustom) btnCustom.classList.toggle('active', titleMode === 'custom');
    if (customBox) customBox.style.display = titleMode === 'custom' ? 'flex' : 'none';

    if (sel) sel.value = currentType;
    if (inpTitle && document.activeElement !== inpTitle) inpTitle.value = this._config.title ?? '';
    if (inpIcon) {
      inpIcon.hass = this._hass;
      inpIcon.value = this._config.icon ?? '';
      inpIcon.placeholder = pIcon;
    }
    if (inpSize && document.activeElement !== inpSize) {
      inpSize.value = this._config.icon_size !== undefined && this._config.icon_size !== '' ? String(this._config.icon_size) : '';
    }

    const valColor = this._config.icon_color ?? '';
    const cObj = this._getColorObj(valColor, isEn);
    const dotEl = this.querySelector('#pp-active-color-dot');
    const lblEl = this.querySelector('#pp-active-color-label');
    if (dotEl) {
      dotEl.style.background = cObj.border ? 'transparent' : cObj.dot;
      dotEl.style.border = cObj.border ? '1.5px solid var(--secondary-text-color)' : '1px solid rgba(128,128,128,0.3)';
    }
    if (lblEl) lblEl.textContent = cObj.label;

    const bClearT = this.querySelector('#pp-clear-title');
    if (bClearT) bClearT.style.display = (this._config.title ?? '').trim() !== '' ? 'inline-flex' : 'none';
    const bClearS = this.querySelector('#pp-clear-size');
    if (bClearS) bClearS.style.display = (this._config.icon_size !== undefined && String(this._config.icon_size).trim() !== '') ? 'inline-flex' : 'none';
    const bClearC = this.querySelector('#pp-clear-color');
    if (bClearC) bClearC.style.display = valColor !== '' ? 'inline-flex' : 'none';

    if (swArrow) swArrow.checked = Boolean(this._config.show_arrow ?? false);
    if (swExp) swExp.checked = Boolean(this._config.expanded ?? false);
  }

  _fireChanged() {
    this.dispatchEvent(new CustomEvent('config-changed', {
      detail: { config: this._config },
      bubbles: true,
      composed: true
    }));
  }
}

if (!customElements.get('porcentaje-panadero-expander-card')) {
  customElements.define('porcentaje-panadero-expander-card', PorcentajePanaderoExpanderCard);
}
if (!customElements.get('porcentaje-panadero-expander-card-editor')) {
  customElements.define('porcentaje-panadero-expander-card-editor', PorcentajePanaderoExpanderCardEditor);
}

window.customCards = window.customCards || new Array();
if (!window.customCards.some((c) => c.type === 'porcentaje-panadero-expander-card')) {
  window.customCards.push({
    type: 'porcentaje-panadero-expander-card',
    name: 'Porcentaje Panadero Card',
    preview: false,
    description: 'All-in-one collapsible and configurable card for Baker Percentage.'
  });
}



// PorcentajePanaderoDashboardPanel

const PP_PANEL_DEFAULT_LAYOUT = new Array(
  { card_type: 'custom:porcentaje-panadero-formula-card', col: 1, expanded: true },
  { card_type: 'custom:porcentaje-panadero-calculadora-card', col: 2, expanded: false },
  { card_type: 'custom:porcentaje-panadero-notas-card', col: 1, expanded: false },
  { card_type: 'custom:porcentaje-panadero-control-termico-card', col: 2, expanded: false },
  { card_type: 'custom:porcentaje-panadero-info-card', col: 1, expanded: false },
  { card_type: 'custom:porcentaje-panadero-control-panel-card', col: 2, expanded: false }
);

class PorcentajePanaderoDashboardPanel extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: 'open' });
    this._initialized = false;
    this._cards = new Array();
    this._settingsOpen = false;
    this._numCols = this._cargarNumCols();
    this._layout = this._cargarLayout();
  }

  _normalizarCol(val) {
    if (val === 'izq' || val === 1 || val === '1') return 1;
    if (val === 'der' || val === 2 || val === '2') return 2;
    if (val === 'cen' || val === 3 || val === '3') return 3;
    return 1;
  }

  _cargarNumCols() {
    try {
      const n = parseInt(localStorage.getItem('pp_dashboard_cols_v1') || '2', 10);
      if (n >= 1 && n <= 3) return n;
    } catch (e) {}
    return 2;
  }

  _guardarNumCols() {
    try {
      localStorage.setItem('pp_dashboard_cols_v1', String(this._numCols));
    } catch (e) {}
  }

  _cargarLayout() {
    try {
      const raw = localStorage.getItem('pp_dashboard_layout_v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length === PP_PANEL_DEFAULT_LAYOUT.length) {
          return parsed.map((item) => ({
            ...item,
            col: this._normalizarCol(item.col)
          }));
        }
      }
    } catch (e) {}
    return PP_PANEL_DEFAULT_LAYOUT.map((item) => ({ ...item }));
  }

  _guardarLayout() {
    try {
      localStorage.setItem('pp_dashboard_layout_v1', JSON.stringify(this._layout));
    } catch (e) {}
    if (this._hass) {
      this._hass.callService('porcentaje_panadero', 'guardar_panel_layout', {
        layout: this._layout,
        num_cols: this._numCols
      });
    }
  }

  _getColsEfectivas() {
    const w = window.innerWidth;
    if (w <= 860) return 1;
    if (w <= 1220 && this._numCols > 2) return 2;
    return this._numCols;
  }

  set hass(hass) {
    this._hass = hass;
    const srvLayoutObj = hass?.states['sensor.receta_en_el_obrador']?.attributes?.panel_layout;
    if (srvLayoutObj && Array.isArray(srvLayoutObj.layout) && srvLayoutObj.layout.length === PP_PANEL_DEFAULT_LAYOUT.length) {
      const claveSrv = JSON.stringify(srvLayoutObj);
      if (this._ultimaClaveSrvLayout !== claveSrv) {
        this._ultimaClaveSrvLayout = claveSrv;
        this._layout = srvLayoutObj.layout.map((item) => ({
          ...item,
          col: this._normalizarCol(item.col)
        }));
        const nColsSrv = parseInt(srvLayoutObj.num_cols, 10);
        if (nColsSrv >= 1 && nColsSrv <= 3) {
          this._numCols = nColsSrv;
          this._guardarNumCols();
        }
        try { localStorage.setItem('pp_dashboard_layout_v1', JSON.stringify(this._layout)); } catch (e) {}
        if (this._initialized) {
          this._colsActualesVista = this._getColsEfectivas();
          this._renderSettingsBox();
          this._renderGrid();
        }
      }
    } else if (!this._subidoInicialSrv && hass?.states['sensor.receta_en_el_obrador']) {
      this._subidoInicialSrv = true;
      this._guardarLayout();
    }
    if (!this._initialized) {
      this._initPanel();
    }
    this._cards.forEach((c) => {
      try { c.hass = hass; } catch (e) {}
    });
  }

  set panel(panel) {
    this._panel = panel;
  }

  set narrow(narrow) {
    this._narrow = narrow;
    const btn = this.shadowRoot?.querySelector('ha-menu-button');
    if (btn) btn.narrow = narrow;
  }

  _initPanel() {
    if (!this._hass) return;
    this._initialized = true;

    const isEn = (this._hass.language || 'es').startsWith('en');
    const style = document.createElement('style');
    style.textContent = [
      ':host { display: flex; flex-direction: column; width: 100%; height: 100vh; height: 100dvh; overflow: hidden; background-color: var(--primary-background-color); color: var(--primary-text-color); font-family: var(--paper-font-body1_-_font-family, inherit); box-sizing: border-box; }',
      '.pp-toolbar { display: flex; align-items: center; justify-content: space-between; gap: 12px; height: 56px; flex-shrink: 0; padding: 0 16px; background-color: var(--primary-background-color); color: var(--primary-text-color); z-index: 10; border-bottom: 1px solid var(--divider-color, rgba(255,255,255,0.08)); }',
      '.pp-scroll-area { flex: 1; min-height: 0; display: flex; flex-direction: column; overflow: hidden; }',
      '.pp-toolbar-left { display: flex; align-items: center; gap: 12px; }',
      '.pp-toolbar-title { font-size: 20px; font-weight: 400; display: flex; align-items: center; gap: 8px; }',
      '.pp-gear-btn { background: transparent; border: none; color: var(--secondary-text-color); width: 38px; height: 38px; border-radius: 50%; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }',
      '.pp-gear-btn:hover { background: rgba(128,128,128,0.16); color: var(--primary-text-color); }',
      '.pp-cfg-box { width: calc(100% - 32px); margin: 16px 16px 0 16px; padding: 16px; background: var(--card-background-color, #fff); border: 1px solid var(--divider-color); border-radius: 14px; display: none; flex-direction: column; gap: 10px; box-sizing: border-box; flex-shrink: 0; max-height: 55vh; overflow-y: auto; }',
      '.pp-cfg-box.open { display: flex; }',
      '.pp-cfg-head { display: flex; justify-content: space-between; align-items: center; gap: 10px; border-bottom: 1px solid var(--divider-color); padding-bottom: 10px; font-weight: bold; font-size: 14px; text-transform: uppercase; flex-wrap: wrap; }',
      '.pp-cfg-head-actions { display: flex; align-items: center; gap: 8px; flex-wrap: wrap; }',
      '.pp-cols-seg { display: inline-flex; align-items: center; background: var(--secondary-background-color, rgba(0,0,0,0.06)); border: 1px solid var(--divider-color); border-radius: 8px; padding: 2px; gap: 2px; }',
      '.pp-cols-lbl { font-size: 11px; font-weight: bold; color: var(--secondary-text-color); padding: 0 6px; text-transform: uppercase; }',
      '.pp-cfg-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 8px 12px; border-radius: 8px; background: var(--secondary-background-color, rgba(0,0,0,0.03)); }',
      '.pp-cfg-name { font-size: 13px; font-weight: bold; flex: 1; min-width: 0; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
      '.pp-cfg-ctrls { display: flex; align-items: center; justify-content: flex-end; gap: 6px; flex-shrink: 0; }',
      '.pp-cfg-btn { border: 1px solid var(--divider-color); background: var(--card-background-color, #fff); color: var(--primary-text-color); border-radius: 6px; padding: 5px 10px; font-size: 11px; font-weight: bold; cursor: pointer; text-transform: uppercase; }',
      '.pp-cfg-btn-fold { min-width: 84px; text-align: center; }',
      '@media (max-width: 640px) { .pp-cfg-row { flex-wrap: wrap; } .pp-cfg-name { min-width: 100%; } .pp-cfg-ctrls { width: 100%; justify-content: flex-end; } }',
	  '.pp-cfg-btn:disabled { opacity: 0.35; cursor: default; }',
      '.pp-cfg-btn.on { background: var(--primary-color, #2196f3); color: #fff; border-color: var(--primary-color, #2196f3); }',
      '.pp-col-badge { font-size: 11px; font-weight: bold; color: var(--primary-text-color); min-width: 44px; text-align: center; text-transform: uppercase; }',
      '.pp-cfg-reset { background: var(--error-color, #db4437); color: #fff; border: none; border-radius: 6px; padding: 6px 12px; font-size: 11px; font-weight: bold; cursor: pointer; text-transform: uppercase; }',
      '.pp-grid { flex: 1; min-height: 0; width: 100%; box-sizing: border-box; margin: 0; padding: 16px; display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 16px; align-items: stretch; overflow: hidden; }',
      '.pp-col { display: flex; flex-direction: column; gap: 16px; min-width: 0; min-height: 0; height: 100%; overflow-y: auto; overflow-x: hidden; padding-right: 4px; scrollbar-width: thin; }',
      '@media (max-width: 860px) { :host { height: auto; min-height: 100vh; overflow: visible; } .pp-scroll-area { overflow: visible; display: block; } .pp-grid { display: block; height: auto; overflow: visible; } .pp-col { height: auto; overflow: visible; padding-right: 0; margin-bottom: 16px; } }'
    ].join('\n');

    this.shadowRoot.innerHTML = '';
    this.shadowRoot.appendChild(style);

    const toolbar = document.createElement('div');
    toolbar.className = 'pp-toolbar';

    const leftDiv = document.createElement('div');
    leftDiv.className = 'pp-toolbar-left';
    const menuBtn = document.createElement('ha-menu-button');
    menuBtn.hass = this._hass;
    menuBtn.narrow = Boolean(this._narrow);
    const titleDiv = document.createElement('div');
    titleDiv.className = 'pp-toolbar-title';
    titleDiv.innerHTML = `<ha-icon icon="mdi:baguette"></ha-icon><span>${isEn ? "Baker's Percentage" : 'Porcentaje Panadero'}</span>`;
    leftDiv.append(menuBtn, titleDiv);

    const gearBtn = document.createElement('button');
    gearBtn.type = 'button';
    gearBtn.className = 'pp-gear-btn';
    gearBtn.title = isEn ? 'Customize layout' : 'Personalizar disposición';
    gearBtn.innerHTML = '<ha-icon icon="mdi:cog"></ha-icon>';
    gearBtn.addEventListener('click', () => {
      this._settingsOpen = !this._settingsOpen;
      this._renderSettingsBox();
    });

    toolbar.append(leftDiv, gearBtn);

    this._cfgBox = document.createElement('div');
    this._cfgBox.className = 'pp-cfg-box';

    this._grid = document.createElement('div');
    this._grid.className = 'pp-grid';

    const scrollArea = document.createElement('div');
    scrollArea.className = 'pp-scroll-area';
    scrollArea.append(this._cfgBox, this._grid);
    this.shadowRoot.append(toolbar, scrollArea);

    this._colsActualesVista = this._getColsEfectivas();
    window.addEventListener('resize', () => {
      const colsAhora = this._getColsEfectivas();
      if (colsAhora !== this._colsActualesVista) {
        this._colsActualesVista = colsAhora;
        this._renderSettingsBox();
        this._renderGrid();
      }
    });
    this._renderSettingsBox();
    this._renderGrid();
  }

  _renderSettingsBox() {
    if (!this._cfgBox || !this._hass) return;
    const isEn = (this._hass.language || 'es').startsWith('en');
    const colsEfectivas = this._getColsEfectivas();
    this._cfgBox.classList.toggle('open', this._settingsOpen);
    if (!this._settingsOpen) return;

    this._cfgBox.innerHTML = '';

    const head = document.createElement('div');
    head.className = 'pp-cfg-head';
    const headTitle = document.createElement('span');
    headTitle.textContent = isEn ? 'CUSTOMIZE' : 'PERSONALIZAR';

    const headActions = document.createElement('div');
    headActions.className = 'pp-cfg-head-actions';

    if (window.innerWidth > 860) {
      const colsSeg = document.createElement('div');
      colsSeg.className = 'pp-cols-seg';
      const colsLbl = document.createElement('span');
      colsLbl.className = 'pp-cols-lbl';
      colsLbl.textContent = isEn ? 'Columns:' : 'Columnas:';
      colsSeg.appendChild(colsLbl);

      [1, 2, 3].forEach((n) => {
        const bCol = document.createElement('button');
        bCol.type = 'button';
        bCol.className = 'pp-cfg-btn' + (this._numCols === n ? ' on' : '');
        bCol.textContent = String(n);
        bCol.addEventListener('click', () => {
          this._numCols = n;
          this._guardarNumCols();
          this._guardarLayout();
          this._colsActualesVista = this._getColsEfectivas();
          this._renderSettingsBox();
          this._renderGrid();
        });
        colsSeg.appendChild(bCol);
      });
      headActions.appendChild(colsSeg);
    }

    const btnReset = document.createElement('button');
    btnReset.type = 'button';
    btnReset.className = 'pp-cfg-reset';
    btnReset.textContent = isEn ? 'RESTORE DEFAULT' : 'RESTAURAR ORDEN';
    btnReset.addEventListener('click', () => {
      this._numCols = 2;
      this._guardarNumCols();
      this._layout = PP_PANEL_DEFAULT_LAYOUT.map((i) => ({ ...i }));
      this._guardarLayout();
      this._colsActualesVista = this._getColsEfectivas();
      this._renderSettingsBox();
      this._renderGrid();
    });

    headActions.appendChild(btnReset);
    head.append(headTitle, headActions);
    this._cfgBox.appendChild(head);

    this._layout.forEach((item, idx) => {
      const colActual = Math.min(colsEfectivas, Math.max(1, this._normalizarCol(item.col)));
      const preset = PP_EXPANDER_PRESETS[item.card_type] || {};
      const nombreDefecto = isEn ? (preset.title_en || item.card_type) : (preset.title_es || item.card_type);
      const nombreMostrar = (item.custom_title || '').trim() !== '' ? item.custom_title.trim() : nombreDefecto;

      const row = document.createElement('div');
      row.className = 'pp-cfg-row';

      const lbl = document.createElement('span');
      lbl.className = 'pp-cfg-name';
      lbl.textContent = nombreMostrar;

      const ctrls = document.createElement('div');
      ctrls.className = 'pp-cfg-ctrls';

      const btnRename = document.createElement('button');
      btnRename.type = 'button';
      btnRename.className = 'pp-cfg-btn';
      btnRename.title = isEn ? 'Custom name' : 'Nombre personalizado';
      btnRename.textContent = '✏️';
      btnRename.addEventListener('click', () => {
        const actual = (item.custom_title || '').trim();
        const nuevo = window.prompt(
          isEn ? `Custom name for "${nombreDefecto}" (leave empty for default):` : `Nombre personalizado para "${nombreDefecto}" (vacío = automático):`,
          actual
        );
        if (nuevo === null) return;
        item.custom_title = nuevo.trim();
        this._guardarLayout();
        this._renderSettingsBox();
        this._renderGrid();
      });

      const btnExp = document.createElement('button');
      btnExp.type = 'button';
      btnExp.className = 'pp-cfg-btn pp-cfg-btn-fold' + (item.expanded ? ' on' : '');
      btnExp.textContent = item.expanded
        ? (isEn ? 'ALWAYS OPEN' : 'ABIERTA')
        : (isEn ? 'COLLAPSIBLE' : 'PLEGADA');
      btnExp.addEventListener('click', () => {
        item.expanded = !item.expanded;
        this._guardarLayout();
        this._renderSettingsBox();
        this._renderGrid();
      });

      ctrls.append(btnRename, btnExp);

      if (colsEfectivas > 1) {
        const btnLeft = document.createElement('button');
        btnLeft.type = 'button';
        btnLeft.className = 'pp-cfg-btn';
        btnLeft.title = isEn ? 'Move column left' : 'Mover columna a la izquierda';
        btnLeft.textContent = '◀';
        btnLeft.disabled = colActual <= 1;
        btnLeft.addEventListener('click', () => {
          if (colActual <= 1) return;
          item.col = colActual - 1;
          this._guardarLayout();
          this._renderSettingsBox();
          this._renderGrid();
        });

        const colBadge = document.createElement('span');
        colBadge.className = 'pp-col-badge';
        colBadge.textContent = `Col. ${colActual}`;

        const btnRight = document.createElement('button');
        btnRight.type = 'button';
        btnRight.className = 'pp-cfg-btn';
        btnRight.title = isEn ? 'Move column right' : 'Mover columna a la derecha';
        btnRight.textContent = '▶';
        btnRight.disabled = colActual >= colsEfectivas;
        btnRight.addEventListener('click', () => {
          if (colActual >= colsEfectivas) return;
          item.col = colActual + 1;
          this._guardarLayout();
          this._renderSettingsBox();
          this._renderGrid();
        });

        ctrls.append(btnLeft, colBadge, btnRight);
      }

      const btnUp = document.createElement('button');
      btnUp.type = 'button';
      btnUp.className = 'pp-cfg-btn';
      btnUp.textContent = '▲';
      btnUp.disabled = idx === 0;
      btnUp.addEventListener('click', () => {
        if (idx === 0) return;
        const tmp = this._layout[idx - 1];
        this._layout[idx - 1] = this._layout[idx];
        this._layout[idx] = tmp;
        this._guardarLayout();
        this._renderSettingsBox();
        this._renderGrid();
      });

      const btnDown = document.createElement('button');
      btnDown.type = 'button';
      btnDown.className = 'pp-cfg-btn';
      btnDown.textContent = '▼';
      btnDown.disabled = idx === this._layout.length - 1;
      btnDown.addEventListener('click', () => {
        if (idx >= this._layout.length - 1) return;
        const tmp = this._layout[idx + 1];
        this._layout[idx + 1] = this._layout[idx];
        this._layout[idx] = tmp;
        this._guardarLayout();
        this._renderSettingsBox();
        this._renderGrid();
      });

      ctrls.append(btnUp, btnDown);
      row.append(lbl, ctrls);
      this._cfgBox.appendChild(row);
    });
  }

  _renderGrid() {
    if (!this._grid || !this._hass) return;
    const colsEfectivas = this._getColsEfectivas();
    this._grid.style.gridTemplateColumns = `repeat(${colsEfectivas}, minmax(0, 1fr))`;
    this._grid.innerHTML = '';
    this._cards = new Array();

    const colsDom = new Array();
    for (let i = 0; i < colsEfectivas; i++) {
      const colDiv = document.createElement('div');
      colDiv.className = 'pp-col';
      colsDom.push(colDiv);
    }

    this._layout.forEach((item) => {
      const colIdx = Math.min(colsEfectivas, Math.max(1, this._normalizarCol(item.col))) - 1;
      const tituloCustom = (item.custom_title || '').trim();
      const el = document.createElement('porcentaje-panadero-expander-card');
      el.setConfig({
        card_type: item.card_type,
        expanded: Boolean(item.expanded),
        show_arrow: !item.expanded,
        title_mode: tituloCustom !== '' ? 'custom' : 'auto',
        title: tituloCustom
      });
      el.hass = this._hass;
      this._cards.push(el);
      colsDom[colIdx].appendChild(el);
    });

    colsDom.forEach((c) => this._grid.appendChild(c));
  }
}

if (!customElements.get('porcentaje-panadero-dashboard-panel')) {
  customElements.define('porcentaje-panadero-dashboard-panel', PorcentajePanaderoDashboardPanel);
}
