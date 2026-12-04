/**
 * COPA CUBITOS — Lógica principal de la aplicación (Vanilla JS)
 * Lee toda la información desde ./datos.json y renderiza:
 *  1. Habilidades activas con filtro rápido por fase y Draft de Venganza
 *  2. Clasificación automática con podio visual, puntos extra y desempates
 *  3. Calendario e historial de las 4 carreras con foto de meta opcional
 */

(() => {
  "use strict";

  // Mapa visual de colores para indicadores del Draft de Venganza
  const COLOR_HEX_MAP = {
    Amarillo: "#ffd60a",
    Rojo: "#ff3355",
    Azul: "#00a8ff",
    Verde: "#22c55e",
    Morado: "#a855f7",
    Naranja: "#ff7b00",
    Negro: "#3b4252",
    Blanco: "#f1f5f9"
  };

  // Iconos por fase de activación
  const FASE_ICONOS = {
    Tirada: "🎲",
    Movimiento: "👟",
    Compra: "💰",
    Pasiva: "🛡️"
  };

  // Estado local de la interfaz
  let datosCampeonato = null;
  let faseSeleccionada = "Todas";

  /* ========================================================================
     UTILIDADES SEGURAS
     ======================================================================== */

  /** Escapa texto para evitar inyección al construir fragmentos HTML */
  function escaparHTML(valor) {
    if (valor === null || valor === undefined) return "";
    return String(valor)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  /**
   * Normaliza rutas de imágenes locales para que funcionen en subcarpetas
   * de GitHub Pages (ej. convierte "/fotos/meta.jpg" en "./fotos/meta.jpg").
   */
  function normalizarRutaLocal(ruta) {
    if (!ruta || typeof ruta !== "string") return "";
    const limpia = ruta.trim();
    if (!limpia) return "";
    if (/^https?:\/\//i.test(limpia) || limpia.startsWith("./")) return limpia;
    if (limpia.startsWith("/")) return `.${limpia}`;
    return `./${limpia}`;
  }

  /**
   * Busca un jugador admitiendo tanto su `id` ("j1") como su `nombre` ("Jugador 1").
   */
  function resolverJugador(referencia, listaJugadores) {
    if (!referencia || typeof referencia !== "string") return null;
    const clave = referencia.trim().toLowerCase();
    if (!clave) return null;
    return (
      listaJugadores.find(
        (j) =>
          String(j.id).trim().toLowerCase() === clave ||
          String(j.nombre).trim().toLowerCase() === clave
      ) || null
    );
  }

  /* ========================================================================
     INICIALIZACIÓN Y CARGA DE DATOS
     ======================================================================== */

  document.addEventListener("DOMContentLoaded", () => {
    configurarNavegacionPestanas();
    configurarFiltrosHabilidades();
    configurarModalFoto();
    cargarDatosCampeonato();
  });

  async function cargarDatosCampeonato() {
    const bannerCarga = document.getElementById("estado-carga");
    const bannerError = document.getElementById("estado-error");
    const contenedorPrincipal = document.getElementById("contenido-principal");

    try {
      const respuesta = await fetch("./datos.json", { cache: "no-cache" });
      if (!respuesta.ok) {
        throw new Error(`No se pudo cargar datos.json (HTTP ${respuesta.status})`);
      }

      datosCampeonato = await respuesta.json();

      bannerCarga.classList.add("hidden");
      bannerError.classList.add("hidden");
      contenedorPrincipal.classList.remove("hidden");

      renderizarTodo(datosCampeonato);
    } catch (error) {
      bannerCarga.classList.add("hidden");
      bannerError.classList.remove("hidden");

      const esProtocoloArchivo = window.location.protocol === "file:";
      bannerError.innerHTML = esProtocoloArchivo
        ? `<strong>Vista local sin servidor detectada:</strong> Los navegadores bloquean la lectura de <code>datos.json</code> al abrir el archivo directamente con doble clic (<code>file://</code>).<br><br>Al subirlo a <strong>GitHub Pages</strong> funcionará directamente, o puedes probarlo en local con <code>python -m http.server 8000</code> / Live Server.`
        : `<strong>Error al leer <code>datos.json</code>:</strong> Comprueba que no falte ninguna coma o comilla tras editar los resultados.<br><br><small>Detalle: ${escaparHTML(error.message)}</small>`;
    }
  }

  function renderizarTodo(datos) {
    renderizarCabecera(datos);
    renderizarHabilidades(datos);
    renderizarClasificacion(datos);
    renderizarCarreras(datos);
  }

  /* ========================================================================
     CABECERA GLOBAL
     ======================================================================== */

  function renderizarCabecera(datos) {
    const info = datos.campeonato || {};
    const carreras = Array.isArray(datos.carreras) ? datos.carreras : [];

    document.getElementById("header-titulo").textContent = info.titulo || "Copa Cubitos";
    document.getElementById("header-edicion").textContent = info.edicion || "Campeonato de 3 Jugadores";

    const pillEstado = document.getElementById("header-estado-pista");
    const textoPista = document.getElementById("header-pista-texto");

    const carreraEnCurso = carreras.find((c) => c.estado === "En curso");
    const finalizadas = carreras.filter((c) => c.estado === "Finalizada").length;

    pillEstado.classList.remove("finished-all");
    if (carreraEnCurso) {
      textoPista.textContent = `C${carreraEnCurso.numero} · En curso`;
    } else if (finalizadas === carreras.length && carreras.length > 0) {
      pillEstado.classList.add("finished-all");
      textoPista.textContent = "Copa Finalizada";
    } else if (info.pistaActivaTexto) {
      textoPista.textContent = info.pistaActivaTexto;
    } else {
      textoPista.textContent = `${finalizadas}/${carreras.length} disputadas`;
    }
  }

  /* ========================================================================
     NAVEGACIÓN INFERIOR ENTRE PESTAÑAS
     ======================================================================== */

  function configurarNavegacionPestanas() {
    const botonesNav = document.querySelectorAll(".bottom-nav .nav-item");
    const paneles = {
      habilidades: document.getElementById("tab-habilidades"),
      clasificacion: document.getElementById("tab-clasificacion"),
      carreras: document.getElementById("tab-carreras")
    };

    botonesNav.forEach((boton) => {
      boton.addEventListener("click", () => {
        const destino = boton.dataset.target;
        if (!paneles[destino]) return;

        botonesNav.forEach((b) => {
          const activo = b === boton;
          b.classList.toggle("active", activo);
          b.setAttribute("aria-selected", activo ? "true" : "false");
        });

        Object.entries(paneles).forEach(([clave, panel]) => {
          const mostrar = clave === destino;
          panel.classList.toggle("active", mostrar);
          panel.hidden = !mostrar;
        });

        window.scrollTo({ top: 0, behavior: "smooth" });
      });
    });
  }

  /* ========================================================================
     PESTAÑA 1: HABILIDADES Y FILTROS RÁPIDOS POR FASE
     ======================================================================== */

  function configurarFiltrosHabilidades() {
    const contenedorFiltros = document.getElementById("filtros-fase");
    const btnMostrarTodas = document.getElementById("btn-mostrar-todas");

    contenedorFiltros.addEventListener("click", (evento) => {
      const boton = evento.target.closest(".filter-chip");
      if (!boton) return;

      aplicarFiltroFase(boton.dataset.fase || "Todas");
    });

    btnMostrarTodas.addEventListener("click", () => {
      aplicarFiltroFase("Todas");
    });
  }

  function aplicarFiltroFase(nuevaFase) {
    faseSeleccionada = nuevaFase;
    const chips = document.querySelectorAll("#filtros-fase .filter-chip");
    chips.forEach((chip) => {
      chip.classList.toggle("active", chip.dataset.fase === faseSeleccionada);
    });

    if (datosCampeonato) {
      pintarTarjetasHabilidad(datosCampeonato.habilidadesActivas?.cartas || []);
    }
  }

  function renderizarHabilidades(datos) {
    const bloqueHab = datos.habilidadesActivas || {};
    const cartas = Array.isArray(bloqueHab.cartas) ? bloqueHab.cartas : [];
    const carreras = Array.isArray(datos.carreras) ? datos.carreras : [];
    const carreraEnCurso = carreras.find((c) => c.estado === "En curso");

    // Cabecera contextual
    const tituloRef =
      bloqueHab.carreraReferencia ||
      (carreraEnCurso ? `Carrera ${carreraEnCurso.numero}: ${carreraEnCurso.nombre}` : "Habilidades Activas");
    document.getElementById("hab-carrera-ref").textContent = tituloRef;
    document.getElementById("hab-set-nombre").textContent = bloqueHab.setNombre || "8 dados de habilidad en mesa";

    // Contadores por fase
    const conteo = { Todas: cartas.length, Tirada: 0, Movimiento: 0, Compra: 0, Pasiva: 0 };
    cartas.forEach((carta) => {
      if (conteo[carta.fase] !== undefined) {
        conteo[carta.fase] += 1;
      }
    });

    Object.entries(conteo).forEach(([fase, cantidad]) => {
      const nodoCuenta = document.getElementById(`count-${fase}`);
      if (nodoCuenta) nodoCuenta.textContent = String(cantidad);
    });

    // Ocultar chip "Pasiva" solo si no hubiera ninguna carta pasiva y no estuviera seleccionado
    const chipPasiva = document.getElementById("chip-btn-pasiva");
    if (chipPasiva) {
      chipPasiva.classList.toggle("hidden", conteo.Pasiva === 0 && faseSeleccionada !== "Pasiva");
    }

    pintarTarjetasHabilidad(cartas);
    renderizarDraftActual(bloqueHab.draftVenganzaRespectoAnterior);
  }

  function pintarTarjetasHabilidad(cartas) {
    const grid = document.getElementById("grid-habilidades");
    const estadoVacio = document.getElementById("habilidades-vacio");

    const filtradas =
      faseSeleccionada === "Todas"
        ? cartas
        : cartas.filter((c) => String(c.fase).toLowerCase() === faseSeleccionada.toLowerCase());

    if (filtradas.length === 0) {
      grid.innerHTML = "";
      estadoVacio.classList.remove("hidden");
      return;
    }

    estadoVacio.classList.add("hidden");

    grid.innerHTML = filtradas
      .map((carta) => {
        const color = escaparHTML(carta.color || "Naranja");
        const nombre = escaparHTML(carta.nombre || "Habilidad sin nombre");
        const coste = escaparHTML(carta.coste ?? "-");
        const simbolo = escaparHTML(carta.simbolo || "🎲");
        const etiquetaSimbolo = carta.etiquetaSimbolo ? ` · ${escaparHTML(carta.etiquetaSimbolo)}` : "";
        const fase = escaparHTML(carta.fase || "Tirada");
        const iconoFase = FASE_ICONOS[carta.fase] || "⚡";
        const caras = carta.carasEspeciales
          ? `<span class="faces-tag">${escaparHTML(carta.carasEspeciales)}</span>`
          : "";
        const descripcion = escaparHTML(carta.descripcion || "");

        return `
          <article class="ability-card" data-color="${color}">
            <div class="ability-card-top">
              <div class="die-identity">
                <div class="die-icon-box" aria-hidden="true" title="Dado ${color}">${simbolo}</div>
                <div class="die-titles">
                  <span class="die-color-label">Dado ${color}${etiquetaSimbolo}</span>
                  <h3 class="ability-name">${nombre}</h3>
                </div>
              </div>
              <div class="cost-coin" title="Coste de compra: ${coste}">
                <span class="cost-coin-val">${coste}</span>
                <span class="cost-coin-lbl">Coste</span>
              </div>
            </div>
            <div class="ability-meta-row">
              <span class="phase-badge" data-fase="${fase}">${iconoFase} ${fase}</span>
              ${caras}
            </div>
            <p class="ability-desc">${descripcion}</p>
          </article>
        `;
      })
      .join("");
  }

  function renderizarDraftActual(draftInfo) {
    const contenedor = document.getElementById("contenido-draft-actual");
    if (!draftInfo || !draftInfo.activo) {
      const resumen =
        draftInfo?.resumen ||
        "No hay cambios del Draft de Venganza respecto a una carrera anterior (set inicial en juego).";
      contenedor.innerHTML = `<p>${escaparHTML(resumen)}</p>`;
      return;
    }

    const cambios = Array.isArray(draftInfo.cambios) ? draftInfo.cambios : [];
    const intro = draftInfo.resumen ? `<p>${escaparHTML(draftInfo.resumen)}</p>` : "";

    if (cambios.length === 0) {
      contenedor.innerHTML = intro || "<p>Sin cambios registrados para esta pista.</p>";
      return;
    }

    const listaHTML = cambios
      .map((item) => {
        const colorHex = COLOR_HEX_MAP[item.color] || "#ff7b00";
        const notaExtra = item.motivo
          ? `<p style="margin-top:4px;font-size:0.78rem;color:var(--text-muted);">${escaparHTML(item.motivo)}</p>`
          : "";
        return `
          <div class="draft-swap-item">
            <div class="draft-swap-header">
              <span class="draft-color-dot">
                <span class="color-pip" style="background:${colorHex};"></span>
                Dado ${escaparHTML(item.color || "")}
              </span>
              <span>${escaparHTML(item.elegidoPor || "")}</span>
            </div>
            <div class="draft-cards-flow">
              <span class="card-old">${escaparHTML(item.cartaSaliente || "Anterior")}</span>
              <span class="card-arrow" aria-hidden="true">→</span>
              <span class="card-new">${escaparHTML(item.cartaEntrante || "Nueva")}</span>
            </div>
            ${notaExtra}
          </div>
        `;
      })
      .join("");

    contenedor.innerHTML = `${intro}<div class="draft-swap-list">${listaHTML}</div>`;
  }

  /* ========================================================================
     PESTAÑA 2: CLASIFICACIÓN AUTOMÁTICA Y CRITERIOS DE DESEMPATE
     ======================================================================== */

  function calcularClasificacion(datos) {
    const jugadoresBase = Array.isArray(datos.jugadores) ? datos.jugadores : [];
    const carreras = Array.isArray(datos.carreras) ? datos.carreras : [];
    const reglas = {
      primero: Number(datos.sistemaPuntuacion?.primero ?? 5),
      segundo: Number(datos.sistemaPuntuacion?.segundo ?? 3),
      tercero: Number(datos.sistemaPuntuacion?.tercero ?? 1),
      puntoExtra: Number(datos.sistemaPuntuacion?.puntoExtra ?? 1)
    };

    // Inicializar ficha estadística de cada jugador
    const mapaEstadisticas = new Map();
    jugadoresBase.forEach((jugador, indiceOriginal) => {
      mapaEstadisticas.set(jugador.id, {
        ...jugador,
        indiceOriginal,
        puntosCarrera: [null, null, null, null],
        extraEnCarrera: [false, false, false, false],
        puntosExtraTotal: 0,
        victorias: 0,
        totalPuntos: 0,
        posicionPorCarrera: {} // numeroCarrera -> 1 | 2 | 3
      });
    });

    // Ordenar carreras por número para evaluar correctamente la última disputada
    const carrerasOrdenadas = [...carreras].sort((a, b) => (a.numero || 0) - (b.numero || 0));
    let ultimaCarreraConPodio = null;
    let totalDisputadas = 0;

    carrerasOrdenadas.forEach((carrera, idx) => {
      const slot = (carrera.numero || idx + 1) - 1;
      const podio = carrera.podio || {};

      const jPrimero = resolverJugador(podio.primero, jugadoresBase);
      const jSegundo = resolverJugador(podio.segundo, jugadoresBase);
      const jTercero = resolverJugador(podio.tercero, jugadoresBase);
      const hayResultadoPodio = Boolean(jPrimero || jSegundo || jTercero || carrera.estado === "Finalizada");

      if (hayResultadoPodio && (jPrimero || jSegundo || jTercero)) {
        totalDisputadas += 1;
        ultimaCarreraConPodio = carrera.numero || idx + 1;
      }

      if (jPrimero) {
        const st = mapaEstadisticas.get(jPrimero.id);
        st.puntosCarrera[slot] = (st.puntosCarrera[slot] ?? 0) + reglas.primero;
        st.totalPuntos += reglas.primero;
        st.victorias += 1;
        st.posicionPorCarrera[carrera.numero] = 1;
      }

      if (jSegundo) {
        const st = mapaEstadisticas.get(jSegundo.id);
        st.puntosCarrera[slot] = (st.puntosCarrera[slot] ?? 0) + reglas.segundo;
        st.totalPuntos += reglas.segundo;
        st.posicionPorCarrera[carrera.numero] = 2;
      }

      if (jTercero) {
        const st = mapaEstadisticas.get(jTercero.id);
        st.puntosCarrera[slot] = (st.puntosCarrera[slot] ?? 0) + reglas.tercero;
        st.totalPuntos += reglas.tercero;
        st.posicionPorCarrera[carrera.numero] = 3;
      }

      // Punto Extra opcional (+1 pt)
      const refExtra =
        typeof carrera.puntoExtra === "string" ? carrera.puntoExtra : carrera.puntoExtra?.jugador;
      const jExtra = resolverJugador(refExtra, jugadoresBase);
      if (jExtra) {
        const st = mapaEstadisticas.get(jExtra.id);
        st.puntosExtraTotal += reglas.puntoExtra;
        st.totalPuntos += reglas.puntoExtra;
        st.extraEnCarrera[slot] = true;
      }
    });

    // Ordenación automática con desempates oficiales:
    // 1.º Mayor puntuación total
    // 2.º Más victorias (primeros puestos)
    // 3.º Mejor posición en la última carrera disputada
    const clasificados = Array.from(mapaEstadisticas.values()).sort((a, b) => {
      if (b.totalPuntos !== a.totalPuntos) {
        return b.totalPuntos - a.totalPuntos;
      }
      if (b.victorias !== a.victorias) {
        return b.victorias - a.victorias;
      }
      if (ultimaCarreraConPodio !== null) {
        const posA = a.posicionPorCarrera[ultimaCarreraConPodio] ?? 99;
        const posB = b.posicionPorCarrera[ultimaCarreraConPodio] ?? 99;
        if (posA !== posB) {
          return posA - posB;
        }
      }
      return a.indiceOriginal - b.indiceOriginal;
    });

    return {
      clasificados,
      reglas,
      totalDisputadas,
      totalCarreras: carreras.length || 4,
      ultimaCarreraConPodio
    };
  }

  function renderizarClasificacion(datos) {
    const { clasificados, reglas, totalDisputadas, totalCarreras } = calcularClasificacion(datos);

    // Subtítulo e indicadores
    document.getElementById("clasif-subtitulo").textContent =
      totalDisputadas === 0
        ? "Campeonato en arranque · Sin carreras finalizadas aún"
        : `Actualizada tras ${totalDisputadas} de ${totalCarreras} carreras`;

    document.getElementById("carreras-disputadas-badge").textContent = `${totalDisputadas} / ${totalCarreras} carreras`;
    document.getElementById("reglas-puntos-texto").textContent =
      `1.º = ${reglas.primero} pts · 2.º = ${reglas.segundo} pts · 3.º = ${reglas.tercero} pt${reglas.tercero === 1 ? "" : "s"} · Punto Extra = +${reglas.puntoExtra} pt`;

    // Podio visual: orden en pantalla [2.º izquierda, 1.º centro elevado, 3.º derecha]
    const contenedorPodio = document.getElementById("podio-general");
    const primero = clasificados[0];
    const segundo = clasificados[1];
    const tercero = clasificados[2];

    const ordenVisual = [
      { jugador: segundo, puesto: 2, corona: "🥈" },
      { jugador: primero, puesto: 1, corona: "👑" },
      { jugador: tercero, puesto: 3, corona: "🥉" }
    ].filter((slot) => Boolean(slot.jugador));

    contenedorPodio.innerHTML = ordenVisual
      .map(({ jugador, puesto, corona }) => {
        const colorAcento = escaparHTML(jugador.acento || "#ff7b00");
        return `
          <div class="podium-slot rank-${puesto}">
            <div class="podium-player-card" style="border-top: 3px solid ${colorAcento};">
              <div class="podium-crown" aria-hidden="true">${corona}</div>
              <div class="podium-avatar" aria-hidden="true">${escaparHTML(jugador.avatar || "🎲")}</div>
              <div class="podium-name" title="${escaparHTML(jugador.nombre)}">${escaparHTML(jugador.nombre)}</div>
              <div class="podium-points">${jugador.totalPuntos}<span>pts</span></div>
              <div class="podium-meta">🏆 ${jugador.victorias} vic. · ⭐ +${jugador.puntosExtraTotal}</div>
            </div>
            <div class="podium-pedestal">${puesto}.º</div>
          </div>
        `;
      })
      .join("");

    // Tabla resumen C1..C4, Extra, Victorias y Total
    const tbody = document.getElementById("tabla-clasificacion-body");
    tbody.innerHTML = clasificados
      .map((jugador, idx) => {
        const celdasCarreras = [0, 1, 2, 3]
          .map((i) => {
            const val = jugador.puntosCarrera[i];
            const ganoExtra = jugador.extraEnCarrera[i];
            if (val === null && !ganoExtra) {
              return `<td class="pts-empty">—</td>`;
            }
            const estrella = ganoExtra ? `<sup title="Obtuvo el Punto Extra en C${i + 1}" style="color:#6ee7b7;">★</sup>` : "";
            return `<td>${val ?? 0}${estrella}</td>`;
          })
          .join("");

        const textoExtra =
          jugador.puntosExtraTotal > 0
            ? `<span class="extra-pill">+${jugador.puntosExtraTotal}</span>`
            : `<span class="pts-empty">0</span>`;

        return `
          <tr>
            <td><strong>${idx + 1}.º</strong></td>
            <td class="col-player">
              <div class="player-cell-wrap">
                <span class="player-color-bar" style="background:${escaparHTML(jugador.acento || "#ff7b00")};"></span>
                <span>${escaparHTML(jugador.nombre)}</span>
              </div>
            </td>
            ${celdasCarreras}
            <td>${textoExtra}</td>
            <td>${jugador.victorias}</td>
            <td class="col-total">${jugador.totalPuntos}</td>
          </tr>
        `;
      })
      .join("");
  }

  /* ========================================================================
     PESTAÑA 3: CARRERAS (CALENDARIO, FOTOS DE META Y DRAFT)
     ======================================================================== */

  function renderizarCarreras(datos) {
    const lista = document.getElementById("lista-carreras");
    const carreras = Array.isArray(datos.carreras) ? datos.carreras : [];
    const jugadores = Array.isArray(datos.jugadores) ? datos.jugadores : [];
    const reglas = {
      primero: Number(datos.sistemaPuntuacion?.primero ?? 5),
      segundo: Number(datos.sistemaPuntuacion?.segundo ?? 3),
      tercero: Number(datos.sistemaPuntuacion?.tercero ?? 1),
      puntoExtra: Number(datos.sistemaPuntuacion?.puntoExtra ?? 1)
    };

    lista.innerHTML = carreras
      .map((carrera) => {
        const estado = carrera.estado || "Pendiente";
        const fecha = carrera.fecha || "Fecha por definir";
        const podio = carrera.podio || {};

        const j1 = resolverJugador(podio.primero, jugadores);
        const j2 = resolverJugador(podio.segundo, jugadores);
        const j3 = resolverJugador(podio.tercero, jugadores);

        const nombre1 = j1 ? j1.nombre : podio.primero || "—";
        const nombre2 = j2 ? j2.nombre : podio.segundo || "—";
        const nombre3 = j3 ? j3.nombre : podio.tercero || "—";

        // Punto Extra
        const refExtra =
          typeof carrera.puntoExtra === "string" ? carrera.puntoExtra : carrera.puntoExtra?.jugador;
        const motivoExtra =
          typeof carrera.puntoExtra === "object" && carrera.puntoExtra?.motivo
            ? carrera.puntoExtra.motivo
            : "";
        const jExtra = resolverJugador(refExtra, jugadores);
        const nombreExtra = jExtra ? jExtra.nombre : refExtra;

        const textoPuntoExtra = nombreExtra
          ? `<strong>${escaparHTML(nombreExtra)}</strong> (+${reglas.puntoExtra} pt)${motivoExtra ? ` · ${escaparHTML(motivoExtra)}` : ""}`
          : motivoExtra
            ? escaparHTML(motivoExtra)
            : "Sin asignar";

        // Foto opcional de línea de meta (/fotos/)
        const rutaFoto = normalizarRutaLocal(carrera.fotoMeta);
        const tituloCarrera = `Carrera ${carrera.numero}: ${carrera.nombre}`;
        const bloqueFotoHTML = rutaFoto
          ? `
            <div class="finish-photo-wrap">
              <button
                type="button"
                class="finish-photo-btn"
                data-foto-src="${escaparHTML(rutaFoto)}"
                data-foto-caption="${escaparHTML(tituloCarrera)}"
              >
                <img
                  src="${escaparHTML(rutaFoto)}"
                  alt="Línea de meta — ${escaparHTML(tituloCarrera)}"
                  loading="lazy"
                />
                <span class="finish-photo-label">
                  <span>📸 Foto de línea de meta</span>
                  <span>Tocar para ampliar ⤢</span>
                </span>
              </button>
            </div>
          `
          : `
            <div class="finish-photo-placeholder">
              <span aria-hidden="true">📷</span>
              <span>Foto de meta opcional (añadir en <code>fotos/</code> y enlazar en <code>datos.json</code>)</span>
            </div>
          `;

        // Notas del Draft de Venganza hacia la siguiente pista
        const draft = carrera.draftVenganza || {};
        const lineasDraft = [];
        if (draft.cambioTercero) {
          lineasDraft.push(`<p>🥉 <strong>3.º elige:</strong> ${escaparHTML(draft.cambioTercero)}</p>`);
        }
        if (draft.cambioSegundo) {
          lineasDraft.push(`<p>🥈 <strong>2.º elige:</strong> ${escaparHTML(draft.cambioSegundo)}</p>`);
        }
        if (draft.notas) {
          lineasDraft.push(`<p>${escaparHTML(draft.notas)}</p>`);
        }
        if (lineasDraft.length === 0) {
          lineasDraft.push(`<p style="color:var(--text-muted);">Se decidirá al concluir esta carrera (3.º y 2.º cambian 1 color cada uno).</p>`);
        }

        return `
          <article class="race-card" data-estado="${escaparHTML(estado)}">
            <header class="race-card-header">
              <div>
                <span class="race-num-label">Carrera ${escaparHTML(carrera.numero)}</span>
                <h3 class="race-title">${escaparHTML(carrera.nombre)}</h3>
                <p class="race-date">📅 ${escaparHTML(fecha)}</p>
              </div>
              <span class="race-status-badge" data-estado="${escaparHTML(estado)}">${escaparHTML(estado)}</span>
            </header>

            <div class="race-card-body">
              <!-- Podio de la pista -->
              <div class="race-podium-list" aria-label="Podio de ${escaparHTML(tituloCarrera)}">
                <div class="race-podium-box">
                  <span class="race-podium-medal">🥇 1.º puesto</span>
                  <span class="race-podium-player ${nombre1 === "—" ? "is-pending" : ""}">${escaparHTML(nombre1)}</span>
                  <span class="race-podium-pts">+${reglas.primero} pts</span>
                </div>
                <div class="race-podium-box">
                  <span class="race-podium-medal">🥈 2.º puesto</span>
                  <span class="race-podium-player ${nombre2 === "—" ? "is-pending" : ""}">${escaparHTML(nombre2)}</span>
                  <span class="race-podium-pts">+${reglas.segundo} pts</span>
                </div>
                <div class="race-podium-box">
                  <span class="race-podium-medal">🥉 3.º puesto</span>
                  <span class="race-podium-player ${nombre3 === "—" ? "is-pending" : ""}">${escaparHTML(nombre3)}</span>
                  <span class="race-podium-pts">+${reglas.tercero} pt</span>
                </div>
              </div>

              <!-- Punto Extra -->
              <div class="race-info-row">
                <span class="race-info-icon" aria-hidden="true">⭐</span>
                <div class="race-info-content">
                  <strong>Punto Extra</strong>
                  <p>${textoPuntoExtra}</p>
                </div>
              </div>

              <!-- Foto de línea de meta -->
              ${bloqueFotoHTML}

              <!-- Draft de Venganza -->
              <div class="race-info-row">
                <span class="race-info-icon" aria-hidden="true">🔄</span>
                <div class="race-info-content">
                  <strong>Draft de Venganza (siguiente pista)</strong>
                  <div class="race-draft-lines">
                    ${lineasDraft.join("")}
                  </div>
                </div>
              </div>
            </div>
          </article>
        `;
      })
      .join("");

    // Manejo elegante si una foto configurada en datos.json aún no existe en /fotos/
    lista.querySelectorAll(".finish-photo-btn img").forEach((img) => {
      img.addEventListener("error", () => {
        const contenedor = img.closest(".finish-photo-wrap");
        if (contenedor) {
          const rutaEsperada = img.getAttribute("src") || "";
          contenedor.outerHTML = `
            <div class="finish-photo-placeholder">
              <span aria-hidden="true">⚠️</span>
              <span>Imagen no encontrada en <code>${escaparHTML(rutaEsperada)}</code>. Súbela a la carpeta <code>fotos/</code>.</span>
            </div>
          `;
        }
      });
    });
  }

  /* ========================================================================
     VISOR MODAL DE FOTO DE LÍNEA DE META
     ======================================================================== */

  function configurarModalFoto() {
    const modal = document.getElementById("modal-foto");
    const modalImg = document.getElementById("modal-foto-img");
    const modalCaption = document.getElementById("modal-foto-caption");
    const btnCerrar = document.getElementById("cerrar-modal-foto");
    const listaCarreras = document.getElementById("lista-carreras");

    listaCarreras.addEventListener("click", (evento) => {
      const botonFoto = evento.target.closest(".finish-photo-btn");
      if (!botonFoto) return;

      modalImg.src = botonFoto.dataset.fotoSrc || "";
      modalCaption.textContent = botonFoto.dataset.fotoCaption || "";
      modal.classList.remove("hidden");
    });

    const cerrar = () => {
      modal.classList.add("hidden");
      modalImg.src = "";
    };

    btnCerrar.addEventListener("click", cerrar);
    modal.addEventListener("click", (evento) => {
      if (evento.target === modal) cerrar();
    });
    document.addEventListener("keydown", (evento) => {
      if (evento.key === "Escape" && !modal.classList.contains("hidden")) {
        cerrar();
      }
    });
  }
})();
