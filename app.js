/* ============================================================================
   GESTIÓN EL MIRADOR — Prototipo funcional
   Evaluación Parcial N°3 (RQY1102) — Situación evaluativa 1
   Arquitectura por capas en el cliente (RNF07): Datos · Lógica · Vistas.
   Persistencia con localStorage. Sin dependencias externas (funciona offline).
   ============================================================================ */

/* ============================================================================
   CAPA DE DATOS (Repositorio)
   ============================================================================ */
const DB_KEY = "mirador_db_v1";
const SESSION_KEY = "mirador_session";

const Money = n => "$" + Math.round(n).toLocaleString("es-CL");
const todayISO = () => new Date().toISOString().slice(0, 10);
const periodoActual = () => new Date().toISOString().slice(0, 7); // YYYY-MM
const uid = p => p + "_" + Math.random().toString(36).slice(2, 8);

/* RNF01 — Ciberseguridad: las contraseñas se almacenan cifradas con SHA-256
   (Web Crypto API). Nunca se guarda la clave en texto plano. */
async function sha256(text) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
}

const DB = {
  data: null,
  load() { this.data = JSON.parse(localStorage.getItem(DB_KEY) || "null"); return this.data; },
  save() { localStorage.setItem(DB_KEY, JSON.stringify(this.data)); },
  reset() { localStorage.removeItem(DB_KEY); }
};

/* Datos semilla: se crean en la primera ejecución para poder demostrar el sistema. */
async function seed() {
  const h = await sha256("admin123");
  const hr = await sha256("residente123");
  const hc = await sha256("conserje123");

  const departamentos = [
    { id: "D101", numero: "101", piso: 1, tipo: "Propietario", m2: 65, alicuota: 0.65 },
    { id: "D102", numero: "102", piso: 1, tipo: "Arrendatario", m2: 65, alicuota: 0.65 },
    { id: "D205", numero: "205", piso: 2, tipo: "Propietario", m2: 80, alicuota: 0.80 },
    { id: "D310", numero: "310", piso: 3, tipo: "Arrendatario", m2: 50, alicuota: 0.50 },
    { id: "D420", numero: "420", piso: 4, tipo: "Propietario", m2: 90, alicuota: 0.90 }
  ];

  const usuarios = [
    { id: "U1", nombre: "Carolina Soto", rut: "12.345.678-9", email: "admin@mirador.cl", rol: "Administrador", pass: h, deptoId: null },
    { id: "U2", nombre: "Javier Rojas", rut: "18.765.432-1", email: "residente@mirador.cl", rol: "Residente", pass: hr, deptoId: "D205" },
    { id: "U3", nombre: "Pedro Núñez", rut: "9.111.222-3", email: "conserje@mirador.cl", rol: "Conserje", pass: hc, deptoId: null },
    { id: "U4", nombre: "María Lagos", rut: "16.222.333-4", email: "maria@mirador.cl", rol: "Residente", pass: hr, deptoId: "D101" },
    { id: "U5", nombre: "Tomás Vidal", rut: "20.333.444-5", email: "tomas@mirador.cl", rol: "Residente", pass: hr, deptoId: "D310" }
  ];

  const per = periodoActual();
  const cuotas = [
    { id: uid("C"), deptoId: "D205", periodo: per, agua: 9200, luz: 14300, gas: 7600, mantencion: 18000, remuneraciones: 12000, estado: "Pendiente", vence: per + "-10" },
    { id: uid("C"), deptoId: "D101", periodo: per, agua: 7500, luz: 11600, gas: 6200, mantencion: 14600, remuneraciones: 9750, estado: "Pendiente", vence: per + "-10" },
    { id: uid("C"), deptoId: "D310", periodo: per, agua: 5800, luz: 8900, gas: 4800, mantencion: 11200, remuneraciones: 7500, estado: "Pagada", vence: per + "-10" }
  ];

  const egresos = [
    { id: uid("E"), periodo: per, categoria: "Agua", proveedor: "Aguas Andinas", monto: 480000, respaldo: "Boleta N°88213" },
    { id: uid("E"), periodo: per, categoria: "Electricidad", proveedor: "Enel", monto: 720000, respaldo: "Factura N°55102" },
    { id: uid("E"), periodo: per, categoria: "Gas", proveedor: "Metrogas", monto: 360000, respaldo: "Boleta N°33480" },
    { id: uid("E"), periodo: per, categoria: "Remuneraciones", proveedor: "Personal edificio", monto: 1450000, respaldo: "Liquidaciones 06" }
  ];

  const solicitudes = [
    { id: uid("S"), deptoId: "D101", tipo: "Mantenimiento", titulo: "Filtración en cielo del baño", descripcion: "Hay una mancha de humedad que crece.", estado: "Ingresada", fecha: todayISO(), respuesta: "" },
    { id: uid("S"), deptoId: "D310", tipo: "Queja", titulo: "Ruidos molestos en la noche", descripcion: "Vecino del 311 con música fuerte.", estado: "En Proceso", fecha: todayISO(), respuesta: "Se notificó al residente." }
  ];

  DB.data = {
    departamentos, usuarios, cuotas, pagos: [], solicitudes, bitacora: [], egresos,
    notificaciones: [], correlativoComprobante: 1000
  };
  DB.save();
}

/* ============================================================================
   CAPA DE LÓGICA DE NEGOCIO (Servicios)
   ============================================================================ */
const Sesion = {
  set(u) { sessionStorage.setItem(SESSION_KEY, JSON.stringify({ id: u.id })); },
  clear() { sessionStorage.removeItem(SESSION_KEY); },
  actual() {
    const s = JSON.parse(sessionStorage.getItem(SESSION_KEY) || "null");
    return s ? DB.data.usuarios.find(u => u.id === s.id) : null;
  }
};

const Negocio = {
  // RF02
  async login(email, pass) {
    const u = DB.data.usuarios.find(x => x.email.toLowerCase() === email.toLowerCase());
    if (!u) return { ok: false, msg: "El correo no está registrado." };
    if (u.pass !== await sha256(pass)) return { ok: false, msg: "Contraseña incorrecta." };
    Sesion.set(u);
    return { ok: true, user: u };
  },

  depto: id => DB.data.departamentos.find(d => d.id === id),
  totalCuota: c => c.agua + c.luz + c.gas + c.mantencion + c.remuneraciones,

  cuotasDeDepto(deptoId) { return DB.data.cuotas.filter(c => c.deptoId === deptoId); },

  // RF03 — Genera cuotas mensuales prorrateando cada gasto total por alícuota.
  generarCuotas(periodo, gastos) {
    const suma = sumaAlicuotas();
    const prorratea = (total, alicuota) => Math.round(total * (alicuota / suma));
    let creadas = 0;
    DB.data.departamentos.forEach(d => {
      const existe = DB.data.cuotas.some(c => c.deptoId === d.id && c.periodo === periodo);
      if (existe) return;
      DB.data.cuotas.push({
        id: uid("C"), deptoId: d.id, periodo,
        agua: prorratea(gastos.agua, d.alicuota),
        luz: prorratea(gastos.luz, d.alicuota),
        gas: prorratea(gastos.gas, d.alicuota),
        mantencion: prorratea(gastos.mantencion, d.alicuota),
        remuneraciones: prorratea(gastos.remuneraciones, d.alicuota),
        estado: "Pendiente", vence: periodo + "-10"
      });
      creadas++;
    });
    DB.save();
    return creadas;
  },

  // RF04 + RF05
  pagar(cuotaId, medio) {
    const c = DB.data.cuotas.find(x => x.id === cuotaId);
    if (!c || c.estado === "Pagada") return null;
    c.estado = "Pagada";
    const n = ++DB.data.correlativoComprobante;
    const pago = {
      id: uid("P"), cuotaId: c.id, deptoId: c.deptoId,
      monto: this.totalCuota(c), fecha: todayISO(), medio, comprobante: "CMP-" + n
    };
    DB.data.pagos.push(pago);
    DB.save();
    return pago;
  },

  // RF06 — Notificaciones de cobro a deudores.
  enviarRecordatorios(periodo) {
    const pend = DB.data.cuotas.filter(c => c.periodo === periodo && c.estado !== "Pagada");
    pend.forEach(c => {
      const d = this.depto(c.deptoId);
      const res = DB.data.usuarios.find(u => u.deptoId === c.deptoId);
      DB.data.notificaciones.push({
        id: uid("N"), fecha: todayISO(), canal: "Email",
        para: res ? res.email : "depto " + d.numero,
        asunto: `Recordatorio gasto común ${periodo} — Depto ${d.numero}`,
        detalle: `Monto pendiente ${Money(this.totalCuota(c))}, vence ${c.vence}.`
      });
      if (c.estado === "Pendiente") c.estado = "Vencida";
    });
    DB.save();
    return pend.length;
  },

  // RF08
  crearSolicitud(deptoId, tipo, titulo, descripcion) {
    const s = { id: uid("S"), deptoId, tipo, titulo, descripcion, estado: "Ingresada", fecha: todayISO(), respuesta: "" };
    DB.data.solicitudes.push(s); DB.save(); return s;
  },
  actualizarSolicitud(id, estado, respuesta) {
    const s = DB.data.solicitudes.find(x => x.id === id);
    if (s) { s.estado = estado; if (respuesta != null) s.respuesta = respuesta; DB.save(); }
  },

  // Conserje
  registrarBitacora(conserjeId, turno, nota) {
    DB.data.bitacora.unshift({ id: uid("B"), conserjeId, fecha: new Date().toLocaleString("es-CL"), turno, nota });
    DB.save();
  },

  // RF01
  guardarResidente(r) {
    if (r.id) {
      Object.assign(DB.data.usuarios.find(u => u.id === r.id), r);
    } else {
      DB.data.usuarios.push({ id: uid("U"), rol: "Residente", pass: DB.data.usuarios[1].pass, ...r });
    }
    DB.save();
  },
  eliminarResidente(id) {
    DB.data.usuarios = DB.data.usuarios.filter(u => u.id !== id);
    DB.save();
  },

  // RF09 — Indicadores de gestión.
  informe(periodo) {
    const cuotas = DB.data.cuotas.filter(c => c.periodo === periodo);
    const total = cuotas.reduce((s, c) => s + this.totalCuota(c), 0);
    const recaudado = cuotas.filter(c => c.estado === "Pagada").reduce((s, c) => s + this.totalCuota(c), 0);
    const morosas = cuotas.filter(c => c.estado !== "Pagada");
    const egresos = DB.data.egresos.filter(e => e.periodo === periodo).reduce((s, e) => s + e.monto, 0);
    return {
      total, recaudado, pendiente: total - recaudado,
      morosidad: cuotas.length ? Math.round(morosas.length / cuotas.length * 100) : 0,
      nMorosas: morosas.length, nCuotas: cuotas.length, egresos
    };
  }
};
function sumaAlicuotas() { return DB.data.departamentos.reduce((s, d) => s + d.alicuota, 0); }

/* ============================================================================
   CAPA DE PRESENTACIÓN (Vistas)
   ============================================================================ */
const el = sel => document.querySelector(sel);
const esc = s => String(s ?? "").replace(/[&<>"]/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[m]));

function toast(msg, tipo = "ok") {
  const t = document.createElement("div");
  t.className = "toast " + tipo;
  t.innerHTML = `<span>${tipo === "ok" ? "✓" : tipo === "bad" ? "✕" : "ℹ"}</span><span>${esc(msg)}</span>`;
  el("#toast-root").appendChild(t);
  setTimeout(() => t.remove(), 3200);
}

function modal({ title, body, okText = "Guardar", onOk }) {
  const root = el("#modal-root");
  root.innerHTML = `
    <div class="modal-backdrop">
      <div class="modal">
        <div class="modal-head"><h3>${esc(title)}</h3><button class="close-x">&times;</button></div>
        <div class="modal-body form">${body}</div>
        <div class="modal-foot">
          <button class="btn btn-ghost" data-cancel>Cancelar</button>
          ${onOk ? `<button class="btn btn-primary" data-ok>${esc(okText)}</button>` : ""}
        </div>
      </div>
    </div>`;
  const close = () => (root.innerHTML = "");
  root.querySelector(".close-x").onclick = close;
  root.querySelector("[data-cancel]").onclick = close;
  root.querySelector(".modal-backdrop").onclick = e => { if (e.target.classList.contains("modal-backdrop")) close(); };
  if (onOk) root.querySelector("[data-ok]").onclick = () => { if (onOk() !== false) close(); };
  return close;
}

function tag(estado) {
  const map = {
    "Pagada": "ok", "Pendiente": "warn", "Vencida": "bad",
    "Ingresada": "info", "En Proceso": "warn", "Resuelta": "ok"
  };
  return `<span class="tag ${map[estado] || "muted"}">${esc(estado)}</span>`;
}

/* ---------------- Definición del menú por rol ---------------- */
const MENU = {
  Administrador: [
    { id: "dashboard", ico: "📊", txt: "Resumen" },
    { id: "residentes", ico: "👥", txt: "Residentes" },
    { id: "cuotas", ico: "🧾", txt: "Cuotas y Pagos" },
    { id: "egresos", ico: "📁", txt: "Egresos / Respaldos" },
    { id: "solicitudes", ico: "🛠️", txt: "Solicitudes" },
    { id: "notificaciones", ico: "📨", txt: "Notificaciones" },
    { id: "informes", ico: "📈", txt: "Informes" }
  ],
  Residente: [
    { id: "miestado", ico: "💳", txt: "Mi Estado de Cuenta" },
    { id: "missolicitudes", ico: "🛠️", txt: "Mis Solicitudes" }
  ],
  Conserje: [
    { id: "panelsolic", ico: "🛠️", txt: "Solicitudes" },
    { id: "bitacora", ico: "📋", txt: "Bitácora de Turno" }
  ]
};

const App = {
  user: null,
  page: null,

  start() {
    this.user = Sesion.actual();
    if (!this.user) { el("#login-view").hidden = false; el("#app-view").hidden = true; return; }
    el("#login-view").hidden = true;
    el("#app-view").hidden = false;

    el("#user-name").textContent = this.user.nombre;
    el("#user-email").textContent = this.user.email;
    el("#user-role-label").textContent = this.user.rol;
    el("#user-avatar").textContent = this.user.nombre[0];
    el("#period-badge").textContent = "Período " + periodoActual();

    const items = MENU[this.user.rol];
    el("#main-nav").innerHTML = items.map(i =>
      `<button class="nav-item" data-page="${i.id}"><span class="ico">${i.ico}</span>${i.txt}</button>`).join("");
    el("#main-nav").querySelectorAll(".nav-item").forEach(b =>
      b.onclick = () => { this.go(b.dataset.page); el(".sidebar").classList.remove("open"); });

    this.go(items[0].id);
  },

  go(page) {
    this.page = page;
    document.querySelectorAll(".nav-item").forEach(b => b.classList.toggle("active", b.dataset.page === page));
    const item = MENU[this.user.rol].find(i => i.id === page);
    el("#page-title").textContent = item ? item.txt : "";
    el("#page-container").innerHTML = (this.views[page] || (() => "<p class='empty'>Sección no disponible.</p>")).call(this);
    if (this.after[page]) this.after[page].call(this);
  },

  /* ----- Render de cada vista (devuelven HTML) ----- */
  views: {
    /* ===== ADMINISTRADOR ===== */
    dashboard() {
      const inf = Negocio.informe(periodoActual());
      return `
        <div class="cards">
          ${kpi("👥", DB.data.usuarios.filter(u => u.rol === "Residente").length, "Residentes")}
          ${kpi("🏠", DB.data.departamentos.length, "Departamentos")}
          ${kpi("💰", Money(inf.recaudado), "Recaudado del mes")}
          ${kpi("⚠️", inf.morosidad + "%", "Morosidad")}
        </div>
        ${panel("Cuotas del período " + periodoActual(), tablaCuotas(DB.data.cuotas.filter(c => c.periodo === periodoActual()), false))}
        ${panel("Últimas solicitudes", tablaSolicitudesAdmin(DB.data.solicitudes.slice(-5).reverse(), false))}
        ${panel("Mantenimiento del prototipo",
          `<p class="muted">Restablece toda la información a los datos de ejemplo originales. Útil para dejar el prototipo limpio antes de una demostración (elimina pagos, cuotas y solicitudes creados durante las pruebas).</p>`,
          `<button class="btn btn-danger btn-sm" id="btn-reset-demo">♻️ Restablecer datos de demostración</button>`)}
      `;
    },

    residentes() {
      const res = DB.data.usuarios.filter(u => u.rol === "Residente");
      const rows = res.map(u => {
        const d = Negocio.depto(u.deptoId);
        return `<tr>
          <td>${esc(u.nombre)}</td><td>${esc(u.rut)}</td><td>${esc(u.email)}</td>
          <td>${d ? "Depto " + d.numero + " · " + d.tipo : "<span class='muted'>—</span>"}</td>
          <td class="row-actions">
            <button class="link-btn" data-edit="${u.id}">Editar</button>
            <button class="link-btn danger" data-del="${u.id}">Eliminar</button>
          </td></tr>`;
      }).join("");
      return `
        <div class="help-note">RF01 — Registro y gestión de residentes (propietarios y arrendatarios).</div>
        ${panel("Residentes registrados",
          `<div class="table-wrap"><table class="data">
            <thead><tr><th>Nombre</th><th>RUT</th><th>Correo</th><th>Departamento</th><th></th></tr></thead>
            <tbody>${rows || emptyRow(5)}</tbody></table></div>`,
          `<button class="btn btn-primary btn-sm" id="btn-nuevo-res">+ Nuevo residente</button>`)}
      `;
    },

    cuotas() {
      return `
        <div class="help-note">RF03 — Generación automática de cuotas · RF04 — Registro/conciliación de pagos.</div>
        ${panel("Cuotas y pagos del período " + periodoActual(),
          tablaCuotas(DB.data.cuotas.filter(c => c.periodo === periodoActual()), true),
          `<button class="btn btn-secondary btn-sm" id="btn-gen-cuotas">⚙️ Generar cuotas del mes</button>`)}
        ${panel("Pagos registrados",
          DB.data.pagos.length ? `<div class="table-wrap"><table class="data">
            <thead><tr><th>Comprobante</th><th>Depto</th><th>Fecha</th><th>Medio</th><th class="num">Monto</th></tr></thead>
            <tbody>${DB.data.pagos.slice().reverse().map(p => {
              const d = Negocio.depto(p.deptoId);
              return `<tr><td>${esc(p.comprobante)}</td><td>${d ? "Depto " + d.numero : "—"}</td>
                <td>${esc(p.fecha)}</td><td>${esc(p.medio)}</td><td class="num">${Money(p.monto)}</td></tr>`;
            }).join("")}</tbody></table></div>` : `<p class="empty">Aún no hay pagos registrados.</p>`)}
      `;
    },

    egresos() {
      const rows = DB.data.egresos.filter(e => e.periodo === periodoActual()).map(e =>
        `<tr><td>${esc(e.categoria)}</td><td>${esc(e.proveedor)}</td>
         <td><span class="tag info">${esc(e.respaldo)}</span></td>
         <td class="num">${Money(e.monto)}</td>
         <td><button class="link-btn" data-resp="${esc(e.respaldo)}">Ver respaldo</button></td></tr>`).join("");
      return `
        <div class="help-note">RF07 — Auditoría y transparencia: respaldos digitales de los egresos del edificio.</div>
        ${panel("Egresos del período " + periodoActual(),
          `<div class="table-wrap"><table class="data">
            <thead><tr><th>Categoría</th><th>Proveedor</th><th>Respaldo</th><th class="num">Monto</th><th></th></tr></thead>
            <tbody>${rows || emptyRow(5)}</tbody></table></div>`)}
      `;
    },

    solicitudes() {
      return `<div class="help-note">RF08 — Gestión de solicitudes de mantenimiento y quejas.</div>
        ${panel("Todas las solicitudes", tablaSolicitudesAdmin(DB.data.solicitudes.slice().reverse(), true))}`;
    },

    notificaciones() {
      const rows = DB.data.notificaciones.slice().reverse().map(n =>
        `<tr><td>${esc(n.fecha)}</td><td><span class="tag info">${esc(n.canal)}</span></td>
         <td>${esc(n.para)}</td><td>${esc(n.asunto)}</td><td>${esc(n.detalle)}</td></tr>`).join("");
      return `
        <div class="help-note">RF06 — Notificaciones automáticas de cobro a residentes con deuda.</div>
        ${panel("Bandeja de notificaciones enviadas",
          `<div class="table-wrap"><table class="data">
            <thead><tr><th>Fecha</th><th>Canal</th><th>Para</th><th>Asunto</th><th>Detalle</th></tr></thead>
            <tbody>${rows || emptyRow(5)}</tbody></table></div>`,
          `<button class="btn btn-secondary btn-sm" id="btn-recordatorios">📨 Enviar recordatorios de cobro</button>`)}
      `;
    },

    informes() {
      const inf = Negocio.informe(periodoActual());
      return `
        <div class="help-note">RF09 — Informes de gestión: flujo de caja, morosidad y estado financiero.</div>
        <div class="cards">
          ${kpi("🧾", inf.nCuotas, "Cuotas emitidas")}
          ${kpi("💰", Money(inf.recaudado), "Ingresos recaudados")}
          ${kpi("⏳", Money(inf.pendiente), "Por cobrar")}
          ${kpi("📁", Money(inf.egresos), "Egresos del mes")}
          ${kpi("⚠️", inf.morosidad + "%", inf.nMorosas + " cuotas morosas")}
          ${kpi("📊", Money(inf.recaudado - inf.egresos), "Flujo de caja neto")}
        </div>
        ${panel("Detalle de cuotas " + periodoActual(), tablaCuotas(DB.data.cuotas.filter(c => c.periodo === periodoActual()), false),
          `<button class="btn btn-ghost btn-sm" id="btn-print-informe">🖨️ Exportar / Imprimir informe</button>`)}
      `;
    },

    /* ===== RESIDENTE ===== */
    miestado() {
      const d = Negocio.depto(this.user.deptoId);
      if (!d) return `<p class="empty">Tu cuenta no tiene un departamento asociado.</p>`;
      const cuotas = Negocio.cuotasDeDepto(d.id).slice().reverse();
      const pend = cuotas.filter(c => c.estado !== "Pagada").reduce((s, c) => s + Negocio.totalCuota(c), 0);
      const rows = cuotas.map(c => `<tr>
        <td>${esc(c.periodo)}</td><td class="num">${Money(Negocio.totalCuota(c))}</td>
        <td>${esc(c.vence)}</td><td>${tag(c.estado)}</td>
        <td class="row-actions">
          ${c.estado !== "Pagada" ? `<button class="link-btn" data-pay="${c.id}">Pagar</button>` : ""}
          <button class="link-btn" data-detalle="${c.id}">Detalle</button>
          ${c.estado === "Pagada" ? `<button class="link-btn" data-comp="${c.id}">Comprobante</button>` : ""}
        </td></tr>`).join("");
      return `
        <div class="cards">
          ${kpi("🏠", "Depto " + d.numero, d.tipo + " · " + d.m2 + " m²")}
          ${kpi("⏳", Money(pend), "Saldo pendiente")}
          ${kpi("✅", cuotas.filter(c => c.estado === "Pagada").length, "Cuotas pagadas")}
        </div>
        ${panel("Mis gastos comunes",
          `<div class="table-wrap"><table class="data">
            <thead><tr><th>Período</th><th class="num">Monto</th><th>Vence</th><th>Estado</th><th></th></tr></thead>
            <tbody>${rows || emptyRow(5)}</tbody></table></div>`)}
      `;
    },

    missolicitudes() {
      const d = this.user.deptoId;
      const mis = DB.data.solicitudes.filter(s => s.deptoId === d).slice().reverse();
      const rows = mis.map(s => `<tr>
        <td>${esc(s.fecha)}</td><td><span class="tag muted">${esc(s.tipo)}</span></td>
        <td>${esc(s.titulo)}</td><td>${tag(s.estado)}</td>
        <td>${s.respuesta ? esc(s.respuesta) : "<span class='muted'>Sin respuesta</span>"}</td></tr>`).join("");
      return `
        <div class="help-note">RF08 — Registra solicitudes de mantenimiento o quejas y haz seguimiento de su estado.</div>
        ${panel("Mis solicitudes y quejas",
          `<div class="table-wrap"><table class="data">
            <thead><tr><th>Fecha</th><th>Tipo</th><th>Asunto</th><th>Estado</th><th>Respuesta</th></tr></thead>
            <tbody>${rows || emptyRow(5)}</tbody></table></div>`,
          `<button class="btn btn-primary btn-sm" id="btn-nueva-solic">+ Nueva solicitud</button>`)}
      `;
    },

    /* ===== CONSERJE ===== */
    panelsolic() {
      return `<div class="help-note">RF08 — Actualiza el estado de las solicitudes e incidencias reportadas.</div>
        ${panel("Solicitudes de los residentes", tablaSolicitudesAdmin(DB.data.solicitudes.slice().reverse(), true))}`;
    },

    bitacora() {
      const rows = DB.data.bitacora.map(b =>
        `<tr><td>${esc(b.fecha)}</td><td><span class="tag info">${esc(b.turno)}</span></td><td>${esc(b.nota)}</td></tr>`).join("");
      return `
        ${panel("Registrar entrada de bitácora",
          `<div class="form-grid">
            <label>Turno
              <select id="bt-turno"><option>Mañana</option><option>Tarde</option><option>Noche</option></select>
            </label>
          </div>
          <label>Novedad / observación
            <textarea id="bt-nota" placeholder="Describe la novedad del turno..."></textarea>
          </label>
          <button class="btn btn-primary btn-sm" id="btn-bitacora">Guardar en bitácora</button>`)}
        ${panel("Historial de bitácora",
          `<div class="table-wrap"><table class="data">
            <thead><tr><th>Fecha y hora</th><th>Turno</th><th>Novedad</th></tr></thead>
            <tbody>${rows || emptyRow(3)}</tbody></table></div>`)}
      `;
    }
  },

  /* ----- Lógica posterior al render (eventos) ----- */
  after: {
    residentes() {
      el("#btn-nuevo-res").onclick = () => this.formResidente();
      document.querySelectorAll("[data-edit]").forEach(b => b.onclick = () =>
        this.formResidente(DB.data.usuarios.find(u => u.id === b.dataset.edit)));
      document.querySelectorAll("[data-del]").forEach(b => b.onclick = () => {
        modal({
          title: "Eliminar residente", okText: "Eliminar",
          body: `<p>¿Confirmas eliminar este residente? Esta acción no se puede deshacer.</p>`,
          onOk: () => { Negocio.eliminarResidente(b.dataset.del); toast("Residente eliminado"); this.go("residentes"); }
        });
      });
    },

    cuotas() {
      el("#btn-gen-cuotas").onclick = () => this.formGenerarCuotas();
      this.bindPagos();
    },

    dashboard() {
      this.bindPagos();
      el("#btn-reset-demo").onclick = () => modal({
        title: "Restablecer datos de demostración", okText: "Sí, restablecer",
        body: `<div class="help-note">Se eliminarán todos los cambios hechos durante las pruebas (pagos, cuotas generadas, solicitudes, notificaciones y bitácora) y se volverá a los datos de ejemplo originales.</div>
          <p>¿Confirmas que deseas dejar el prototipo limpio?</p>`,
        onOk: () => {
          (async () => {
            DB.reset();
            await seed();
            this.go("dashboard");
            toast("Datos restablecidos. El prototipo quedó limpio.");
          })();
        }
      });
    },

    egresos() {
      document.querySelectorAll("[data-resp]").forEach(b => b.onclick = () =>
        modal({ title: "Respaldo digital", body: `<div class="help-note">Vista del documento de respaldo (simulada en el prototipo).</div>
          <p><strong>${esc(b.dataset.resp)}</strong></p><p class="muted">📄 Documento escaneado disponible para auditoría (RF07).</p>` }));
    },

    notificaciones() {
      el("#btn-recordatorios").onclick = () => {
        const n = Negocio.enviarRecordatorios(periodoActual());
        toast(n ? `${n} recordatorio(s) enviado(s)` : "No hay cuotas pendientes", n ? "ok" : "info");
        this.go("notificaciones");
      };
    },

    informes() { el("#btn-print-informe").onclick = () => window.print(); },

    solicitudes() { this.bindSolicitudesAdmin(); },
    panelsolic() { this.bindSolicitudesAdmin(); },

    miestado() {
      document.querySelectorAll("[data-pay]").forEach(b => b.onclick = () => this.formPago(b.dataset.pay));
      document.querySelectorAll("[data-detalle]").forEach(b => b.onclick = () => this.detalleCuota(b.dataset.detalle));
      document.querySelectorAll("[data-comp]").forEach(b => b.onclick = () => {
        const pago = DB.data.pagos.find(p => p.cuotaId === b.dataset.comp);
        if (pago) comprobantePDF(pago);
      });
    },

    missolicitudes() {
      el("#btn-nueva-solic").onclick = () => this.formSolicitud();
    },

    bitacora() {
      el("#btn-bitacora").onclick = () => {
        const nota = el("#bt-nota").value.trim();
        if (!nota) return toast("Escribe la novedad del turno", "bad");
        Negocio.registrarBitacora(this.user.id, el("#bt-turno").value, nota);
        toast("Bitácora registrada"); this.go("bitacora");
      };
    }
  },

  /* ----- Acciones reutilizables ----- */
  bindPagos() {
    document.querySelectorAll("[data-pay]").forEach(b => b.onclick = () => this.formPago(b.dataset.pay));
    document.querySelectorAll("[data-comp]").forEach(b => b.onclick = () => {
      const pago = DB.data.pagos.find(p => p.cuotaId === b.dataset.comp);
      if (pago) comprobantePDF(pago);
    });
  },

  bindSolicitudesAdmin() {
    document.querySelectorAll("[data-upd]").forEach(b => b.onclick = () => {
      const s = DB.data.solicitudes.find(x => x.id === b.dataset.upd);
      modal({
        title: "Gestionar solicitud", okText: "Actualizar",
        body: `<p><strong>${esc(s.titulo)}</strong></p><p class="muted">${esc(s.descripcion)}</p>
          <label>Estado
            <select id="sol-estado">
              ${["Ingresada", "En Proceso", "Resuelta"].map(e => `<option ${e === s.estado ? "selected" : ""}>${e}</option>`).join("")}
            </select>
          </label>
          <label>Respuesta al residente
            <textarea id="sol-resp">${esc(s.respuesta)}</textarea>
          </label>`,
        onOk: () => {
          Negocio.actualizarSolicitud(s.id, el("#sol-estado").value, el("#sol-resp").value.trim());
          toast("Solicitud actualizada"); this.go(this.page);
        }
      });
    });
  },

  /* ----- Formularios (modales) ----- */
  formResidente(r) {
    const deptos = DB.data.departamentos;
    modal({
      title: r ? "Editar residente" : "Nuevo residente",
      body: `
        <label>Nombre completo<input id="r-nombre" value="${esc(r?.nombre || "")}"></label>
        <div class="form-grid">
          <label>RUT<input id="r-rut" value="${esc(r?.rut || "")}" placeholder="12.345.678-9"></label>
          <label>Correo<input id="r-email" type="email" value="${esc(r?.email || "")}"></label>
        </div>
        <label>Departamento
          <select id="r-depto">
            <option value="">— Sin asignar —</option>
            ${deptos.map(d => `<option value="${d.id}" ${r?.deptoId === d.id ? "selected" : ""}>Depto ${d.numero} (${d.tipo})</option>`).join("")}
          </select>
        </label>`,
      onOk: () => {
        const nombre = el("#r-nombre").value.trim(), email = el("#r-email").value.trim();
        if (!nombre || !email) { toast("Nombre y correo son obligatorios", "bad"); return false; }
        Negocio.guardarResidente({ id: r?.id, nombre, rut: el("#r-rut").value.trim(), email, deptoId: el("#r-depto").value || null });
        toast(r ? "Residente actualizado" : "Residente registrado"); this.go("residentes");
      }
    });
  },

  formGenerarCuotas() {
    const per = periodoActual();
    if (DB.data.cuotas.some(c => c.periodo === per)) {
      // permitir igual, pero advertir
    }
    modal({
      title: "Generar cuotas del mes", okText: "Generar",
      body: `<div class="help-note">El total de cada gasto se prorratea entre los departamentos según su alícuota (RF03).</div>
        <div class="form-grid">
          <label>Agua (total $)<input id="g-agua" type="number" value="500000"></label>
          <label>Luz (total $)<input id="g-luz" type="number" value="750000"></label>
          <label>Gas (total $)<input id="g-gas" type="number" value="400000"></label>
          <label>Mantención (total $)<input id="g-mant" type="number" value="950000"></label>
          <label>Remuneraciones (total $)<input id="g-rem" type="number" value="650000"></label>
        </div>`,
      onOk: () => {
        const n = Negocio.generarCuotas(per, {
          agua: +el("#g-agua").value, luz: +el("#g-luz").value, gas: +el("#g-gas").value,
          mantencion: +el("#g-mant").value, remuneraciones: +el("#g-rem").value
        });
        toast(n ? `${n} cuota(s) generada(s) para ${per}` : "Las cuotas de este mes ya existían", n ? "ok" : "info");
        this.go("cuotas");
      }
    });
  },

  formPago(cuotaId) {
    const c = DB.data.cuotas.find(x => x.id === cuotaId);
    modal({
      title: "Pagar gasto común", okText: "Pagar " + Money(Negocio.totalCuota(c)),
      body: `<div class="help-note">RF04 — Pago en línea simulado (integración Webpay/Transbank).</div>
        <p>Período <strong>${esc(c.periodo)}</strong> · Total a pagar <strong>${Money(Negocio.totalCuota(c))}</strong></p>
        <label>Medio de pago
          <select id="p-medio"><option>Webpay (Débito)</option><option>Webpay (Crédito)</option><option>Transferencia</option></select>
        </label>`,
      onOk: () => {
        const pago = Negocio.pagar(cuotaId, el("#p-medio").value);
        if (pago) { toast("Pago realizado — comprobante " + pago.comprobante); comprobantePDF(pago); }
        this.go(this.page);
      }
    });
  },

  detalleCuota(id) {
    const c = DB.data.cuotas.find(x => x.id === id);
    modal({
      title: "Detalle de la cuota " + c.periodo,
      body: `<div class="table-wrap"><table class="data">
        <tbody>
          <tr><td>Agua</td><td class="num">${Money(c.agua)}</td></tr>
          <tr><td>Luz</td><td class="num">${Money(c.luz)}</td></tr>
          <tr><td>Gas</td><td class="num">${Money(c.gas)}</td></tr>
          <tr><td>Mantención</td><td class="num">${Money(c.mantencion)}</td></tr>
          <tr><td>Remuneraciones</td><td class="num">${Money(c.remuneraciones)}</td></tr>
          <tr><th>Total</th><th class="num">${Money(Negocio.totalCuota(c))}</th></tr>
        </tbody></table></div>`
    });
  },

  formSolicitud() {
    modal({
      title: "Nueva solicitud", okText: "Enviar",
      body: `<label>Tipo
          <select id="s-tipo"><option>Mantenimiento</option><option>Queja</option></select>
        </label>
        <label>Asunto<input id="s-titulo" placeholder="Resumen breve"></label>
        <label>Descripción<textarea id="s-desc" placeholder="Describe el problema..."></textarea></label>`,
      onOk: () => {
        const t = el("#s-titulo").value.trim();
        if (!t) { toast("Indica un asunto", "bad"); return false; }
        Negocio.crearSolicitud(this.user.deptoId, el("#s-tipo").value, t, el("#s-desc").value.trim());
        toast("Solicitud enviada"); this.go("missolicitudes");
      }
    });
  }
};

/* ---------- Helpers de render ---------- */
function kpi(ico, val, lbl) {
  return `<div class="kpi"><div class="kpi-ico">${ico}</div><div class="kpi-val">${val}</div><div class="kpi-lbl">${esc(lbl)}</div></div>`;
}
function panel(title, body, actions = "") {
  return `<div class="panel"><div class="panel-head"><h3>${esc(title)}</h3>${actions}</div><div class="panel-body">${body}</div></div>`;
}
function emptyRow(cols) { return `<tr><td colspan="${cols}"><p class="empty">Sin registros.</p></td></tr>`; }

function tablaCuotas(cuotas, conAcciones) {
  const rows = cuotas.map(c => {
    const d = Negocio.depto(c.deptoId);
    return `<tr>
      <td>Depto ${d ? d.numero : "?"}</td><td>${esc(c.periodo)}</td>
      <td class="num">${Money(Negocio.totalCuota(c))}</td><td>${esc(c.vence)}</td><td>${tag(c.estado)}</td>
      ${conAcciones ? `<td class="row-actions">
        ${c.estado !== "Pagada" ? `<button class="link-btn" data-pay="${c.id}">Registrar pago</button>` : `<button class="link-btn" data-comp="${c.id}">Comprobante</button>`}
      </td>` : ""}
    </tr>`;
  }).join("");
  return `<div class="table-wrap"><table class="data">
    <thead><tr><th>Departamento</th><th>Período</th><th class="num">Total</th><th>Vence</th><th>Estado</th>${conAcciones ? "<th></th>" : ""}</tr></thead>
    <tbody>${rows || emptyRow(conAcciones ? 6 : 5)}</tbody></table></div>`;
}

function tablaSolicitudesAdmin(lista, conAcciones) {
  const rows = lista.map(s => {
    const d = Negocio.depto(s.deptoId);
    return `<tr>
      <td>${esc(s.fecha)}</td><td>Depto ${d ? d.numero : "?"}</td>
      <td><span class="tag muted">${esc(s.tipo)}</span></td><td>${esc(s.titulo)}</td><td>${tag(s.estado)}</td>
      ${conAcciones ? `<td><button class="link-btn" data-upd="${s.id}">Gestionar</button></td>` : ""}
    </tr>`;
  }).join("");
  return `<div class="table-wrap"><table class="data">
    <thead><tr><th>Fecha</th><th>Depto</th><th>Tipo</th><th>Asunto</th><th>Estado</th>${conAcciones ? "<th></th>" : ""}</tr></thead>
    <tbody>${rows || emptyRow(conAcciones ? 6 : 5)}</tbody></table></div>`;
}

/* RF05 — Comprobante en PDF: se abre una vista imprimible (Guardar como PDF). */
function comprobantePDF(pago) {
  const c = DB.data.cuotas.find(x => x.id === pago.cuotaId);
  const d = Negocio.depto(pago.deptoId);
  const res = DB.data.usuarios.find(u => u.deptoId === pago.deptoId);
  const w = window.open("", "_blank", "width=620,height=720");
  w.document.write(`<!DOCTYPE html><html lang="es"><head><meta charset="utf-8"><title>${pago.comprobante}</title>
    <style>
      body{font-family:Segoe UI,system-ui,sans-serif;color:#1f2a37;padding:34px;max-width:560px;margin:auto}
      .hd{display:flex;align-items:center;gap:12px;border-bottom:3px solid #0f9d8f;padding-bottom:14px}
      .hd h1{font-size:20px;color:#14365c;margin:0}
      .hd small{color:#6b7280}
      h2{font-size:15px;color:#0c7e73;margin:22px 0 8px}
      table{width:100%;border-collapse:collapse;font-size:14px}
      td,th{padding:8px 6px;border-bottom:1px solid #e3e8ef;text-align:left}
      .num{text-align:right}
      .tot{font-weight:800;color:#14365c;font-size:16px}
      .badge{display:inline-block;background:#dcfce7;color:#166534;padding:5px 12px;border-radius:20px;font-weight:700;font-size:12px}
      .ft{margin-top:26px;color:#6b7280;font-size:12px;text-align:center}
      @media print{.no-print{display:none}}
    </style></head><body>
    <div class="hd"><div style="font-size:34px">🏢</div>
      <div><h1>Comprobante de Pago</h1><small>Gestión El Mirador · Gastos Comunes</small></div></div>
    <h2>Datos del comprobante</h2>
    <table>
      <tr><td>N° Comprobante</td><td class="num">${pago.comprobante}</td></tr>
      <tr><td>Fecha de pago</td><td class="num">${pago.fecha}</td></tr>
      <tr><td>Medio de pago</td><td class="num">${pago.medio}</td></tr>
      <tr><td>Estado</td><td class="num"><span class="badge">PAGADO</span></td></tr>
    </table>
    <h2>Residente y departamento</h2>
    <table>
      <tr><td>Residente</td><td class="num">${esc(res ? res.nombre : "—")}</td></tr>
      <tr><td>Departamento</td><td class="num">${d ? "N° " + d.numero + " · Piso " + d.piso : "—"}</td></tr>
      <tr><td>Período</td><td class="num">${c ? c.periodo : "—"}</td></tr>
    </table>
    <h2>Detalle del gasto común</h2>
    <table>
      <tr><td>Agua</td><td class="num">${Money(c.agua)}</td></tr>
      <tr><td>Luz</td><td class="num">${Money(c.luz)}</td></tr>
      <tr><td>Gas</td><td class="num">${Money(c.gas)}</td></tr>
      <tr><td>Mantención</td><td class="num">${Money(c.mantencion)}</td></tr>
      <tr><td>Remuneraciones</td><td class="num">${Money(c.remuneraciones)}</td></tr>
      <tr><td class="tot">TOTAL PAGADO</td><td class="num tot">${Money(pago.monto)}</td></tr>
    </table>
    <p class="ft">Documento generado automáticamente por el sistema Gestión El Mirador.<br>
    Comprobante válido como respaldo de pago de gasto común.</p>
    <div class="no-print" style="text-align:center;margin-top:20px">
      <button onclick="window.print()" style="padding:10px 18px;background:#0f9d8f;color:#fff;border:none;border-radius:8px;font-weight:600;cursor:pointer">🖨️ Guardar como PDF / Imprimir</button>
    </div></body></html>`);
  w.document.close();
}

/* ============================================================================
   ARRANQUE
   ============================================================================ */
async function boot() {
  DB.load();
  if (!DB.data) await seed();

  // Login
  el("#login-form").addEventListener("submit", async e => {
    e.preventDefault();
    const err = el("#login-error"); err.hidden = true;
    const r = await Negocio.login(el("#login-email").value.trim(), el("#login-pass").value);
    if (!r.ok) { err.textContent = r.msg; err.hidden = false; return; }
    App.start();
  });
  document.querySelectorAll(".chip").forEach(c => c.onclick = () => {
    el("#login-email").value = c.dataset.email;
    el("#login-pass").value = c.dataset.pass;
  });

  el("#logout-btn").onclick = () => { Sesion.clear(); App.start(); };
  el("#menu-toggle").onclick = () => el(".sidebar").classList.toggle("open");

  App.start();
}
boot();
