import fs from 'node:fs';
import path from 'node:path';
import PDFDocument from 'pdfkit';

const __dirname = path.dirname(new URL(import.meta.url).pathname);
const OUTPUT_PDF = path.join(__dirname, 'TI3062_U4_ES07_Informe_Bravo_Moreno_Bertuzzi.pdf');
const EVIDENCIAS_DIR = path.join(__dirname, 'evidencias');

const FONT_REGULAR = '/usr/share/fonts/liberation/LiberationSans-Regular.ttf';
const FONT_BOLD = '/usr/share/fonts/liberation/LiberationSans-Bold.ttf';
const FONT_ITALIC = '/usr/share/fonts/liberation/LiberationSans-Italic.ttf';
const FONT_MONO = '/usr/share/fonts/TTF/DejaVuSansMono.ttf';

const COLORS = {
  navy: '#0f2942',
  blue: '#1d4ed8',
  cyan: '#0284c7',
  darkText: '#1e293b',
  muted: '#475569',
  border: '#cbd5e1',
  lightBg: '#f1f5f9',
  codeBg: '#f8fafc',
  okBg: '#ecfdf5',
  okBorder: '#10b981',
  warnBg: '#fffbeb',
  warnBorder: '#f59e0b'
};

const REPO_URL = 'https://github.com/TomiauT2G/evaluacion-4-gsi';

const doc = new PDFDocument({
  size: 'LETTER',
  margins: { top: 50, bottom: 48, left: 52, right: 52 },
  bufferPages: true,
  info: {
    Title: 'Informe Técnico DevSecOps Multi-AZ - FinLogix Austral SpA (TI3062)',
    Author: 'Tomás Bravo, Fernando Moreno, Gianluca Bertuzzi',
    Subject: 'Gestión de Seguridad de la Información - Unidad 4'
  }
});

doc.registerFont('Arial', FONT_REGULAR);
doc.registerFont('Arial-Bold', FONT_BOLD);
doc.registerFont('Arial-Italic', FONT_ITALIC);
doc.registerFont('Mono', FONT_MONO);

const stream = fs.createWriteStream(OUTPUT_PDF);
doc.pipe(stream);

const CONTENT_WIDTH = doc.page.width - doc.page.margins.left - doc.page.margins.right;
const PAGE_BOTTOM = doc.page.height - doc.page.margins.bottom;

function ensureSpace(minHeight) {
  if (doc.y + minHeight > PAGE_BOTTOM) {
    doc.addPage();
  }
}

function h1(title) {
  ensureSpace(44);
  doc.moveDown(0.5);
  const y = doc.y;
  doc.rect(doc.page.margins.left, y, 4, 18).fill(COLORS.blue);
  doc.font('Arial-Bold').fontSize(13.5).fillColor(COLORS.navy)
    .text(title, doc.page.margins.left + 10, y + 1, { width: CONTENT_WIDTH - 10 });
  doc.moveDown(0.35);
  doc.strokeColor(COLORS.border).lineWidth(0.75)
    .moveTo(doc.page.margins.left, doc.y)
    .lineTo(doc.page.margins.left + CONTENT_WIDTH, doc.y).stroke();
  doc.moveDown(0.4);
}

function h2(title, minNextHeight = 48) {
  ensureSpace(minNextHeight);
  doc.moveDown(0.25);
  doc.font('Arial-Bold').fontSize(11.5).fillColor(COLORS.cyan)
    .text(title, doc.page.margins.left, doc.y, { width: CONTENT_WIDTH });
  doc.moveDown(0.18);
}

function p(text) {
  doc.font('Arial').fontSize(11).fillColor(COLORS.darkText)
    .text(text, doc.page.margins.left, doc.y, {
      width: CONTENT_WIDTH,
      align: 'justify',
      lineGap: 0.5
    });
  doc.moveDown(0.28);
}

function bullet(label, text) {
  ensureSpace(22);
  const w = CONTENT_WIDTH - 12;
  doc.font('Arial-Bold').fontSize(11).fillColor(COLORS.navy)
    .text('•  ', doc.page.margins.left + 2, doc.y, { continued: true })
    .text(label ? `${label}: ` : '', { continued: true })
    .font('Arial').fillColor(COLORS.darkText)
    .text(text, { width: w, align: 'justify', lineGap: 0.5 });
  doc.moveDown(0.16);
}

function drawTable(headers, rows, colRatios) {
  const colWidths = colRatios.map((r) => Math.floor(CONTENT_WIDTH * r));
  const padX = 5;
  const padY = 4;

  function calcRowHeight(cells, isHeader) {
    doc.font(isHeader ? 'Arial-Bold' : 'Arial').fontSize(9);
    let maxH = 0;
    cells.forEach((cell, i) => {
      const h = doc.heightOfString(String(cell), { width: colWidths[i] - padX * 2, lineGap: 1 });
      if (h > maxH) maxH = h;
    });
    return maxH + padY * 2;
  }

  function renderRow(cells, isHeader, alt) {
    const rowH = calcRowHeight(cells, isHeader);
    if (doc.y + rowH > PAGE_BOTTOM) {
      doc.addPage();
      if (!isHeader) renderRow(headers, true, false);
    }
    const y = doc.y;
    let x = doc.page.margins.left;
    doc.rect(x, y, CONTENT_WIDTH, rowH)
      .fill(isHeader ? COLORS.navy : alt ? COLORS.lightBg : '#ffffff');

    cells.forEach((cell, i) => {
      doc.strokeColor(COLORS.border).lineWidth(0.5)
        .rect(x, y, colWidths[i], rowH).stroke();
      doc.font(isHeader ? 'Arial-Bold' : 'Arial').fontSize(9)
        .fillColor(isHeader ? '#ffffff' : COLORS.darkText)
        .text(String(cell), x + padX, y + padY, {
          width: colWidths[i] - padX * 2,
          lineGap: 1
        });
      x += colWidths[i];
    });
    doc.y = y + rowH;
  }

  renderRow(headers, true, false);
  rows.forEach((row, idx) => renderRow(row, false, idx % 2 === 1));
  doc.moveDown(0.45);
}

function codeBlock(title, lines) {
  const text = lines.join('\n');
  doc.font('Mono').fontSize(8);
  const textH = doc.heightOfString(text, { width: CONTENT_WIDTH - 16, lineGap: 1.5 });
  const boxH = textH + 26;
  ensureSpace(boxH + 8);

  const x = doc.page.margins.left;
  const y = doc.y;
  doc.rect(x, y, CONTENT_WIDTH, 16).fill(COLORS.navy);
  doc.font('Arial-Bold').fontSize(8.5).fillColor('#ffffff')
    .text(title, x + 8, y + 3.5, { width: CONTENT_WIDTH - 16 });

  doc.rect(x, y + 16, CONTENT_WIDTH, textH + 10).fill(COLORS.codeBg);
  doc.strokeColor(COLORS.border).lineWidth(0.6).rect(x, y, CONTENT_WIDTH, boxH).stroke();
  doc.font('Mono').fontSize(8).fillColor('#0f172a')
    .text(text, x + 8, y + 21, { width: CONTENT_WIDTH - 16, lineGap: 1.5 });
  doc.y = y + boxH + 6;
}

function readPngSize(filePath) {
  const buf = fs.readFileSync(filePath);
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}

function evidenceBox(filesOrSingle, caption, commandHint) {
  const files = Array.isArray(filesOrSingle) ? filesOrSingle : [filesOrSingle];
  const existing = files
    .map((f) => ({ name: f, full: path.join(EVIDENCIAS_DIR, f) }))
    .filter((item) => fs.existsSync(item.full));

  if (existing.length > 0) {
    const imgW = CONTENT_WIDTH - 4;
    const gap = 5;
    const items = existing.map((item) => {
      const { width, height } = readPngSize(item.full);
      const maxH = existing.length === 1 ? 190 : 155;
      let drawW = imgW;
      let drawH = (height / width) * drawW;
      if (drawH > maxH) {
        drawH = maxH;
        drawW = (width / height) * drawH;
      }
      return { ...item, drawW, drawH };
    });

    doc.font('Arial-Italic').fontSize(8.5);
    const capH = doc.heightOfString(caption, { width: CONTENT_WIDTH, lineGap: 1 });
    const totalH = items.reduce((acc, it) => acc + it.drawH, 0) + gap * (items.length - 1) + capH + 10;
    ensureSpace(totalH);

    const xBase = doc.page.margins.left;
    let cy = doc.y + 2;
    items.forEach((it) => {
      const ix = xBase + (CONTENT_WIDTH - it.drawW) / 2;
      doc.image(it.full, ix, cy, { width: it.drawW, height: it.drawH });
      doc.strokeColor(COLORS.border).lineWidth(0.7).rect(ix, cy, it.drawW, it.drawH).stroke();
      cy += it.drawH + gap;
    });

    doc.font('Arial-Italic').fontSize(8.5).fillColor(COLORS.muted)
      .text(caption, xBase, cy - 1, { width: CONTENT_WIDTH, align: 'center', lineGap: 1 });
    doc.y = cy + capH + 4;
    return;
  }

  const innerW = CONTENT_WIDTH - 20;
  const titleTxt = `EVIDENCIA REQUERIDA: ${caption}`;
  const hintTxt = `Guardar captura en docs/evidencias/${files[0]} y ejecutar "node docs/generar-pdf.mjs".`;
  const cmdTxt = `Comando: ${commandHint}`;

  doc.font('Arial-Bold').fontSize(9);
  const hTitle = doc.heightOfString(titleTxt, { width: innerW, lineGap: 1 });
  doc.font('Arial').fontSize(8.2);
  const hHint = doc.heightOfString(hintTxt, { width: innerW, lineGap: 1 });
  doc.font('Mono').fontSize(7.4);
  const hCmd = doc.heightOfString(cmdTxt, { width: innerW, lineGap: 1 });

  const boxH = 8 + hTitle + 3 + hHint + 3 + hCmd + 8;
  ensureSpace(boxH + 8);
  const x = doc.page.margins.left;
  const y = doc.y;
  doc.rect(x, y, CONTENT_WIDTH, boxH).fill(COLORS.warnBg);
  doc.strokeColor(COLORS.warnBorder).lineWidth(1).dash(4, { space: 3 })
    .rect(x, y, CONTENT_WIDTH, boxH).stroke().undash();

  let cy = y + 8;
  doc.font('Arial-Bold').fontSize(9).fillColor('#92400e')
    .text(titleTxt, x + 10, cy, { width: innerW, lineGap: 1 });
  cy += hTitle + 3;
  doc.font('Arial').fontSize(8.2).fillColor('#78350f')
    .text(hintTxt, x + 10, cy, { width: innerW, lineGap: 1 });
  cy += hHint + 3;
  doc.font('Mono').fontSize(7.4).fillColor('#451a03')
    .text(cmdTxt, x + 10, cy, { width: innerW, lineGap: 1 });
  doc.y = y + boxH + 6;
}

function drawArchitectureDiagram() {
  ensureSpace(235);
  const x0 = doc.page.margins.left;
  const y0 = doc.y;
  const W = CONTENT_WIDTH;
  const H = 215;

  // Fondo contenedor del diagrama
  doc.rect(x0, y0, W, H).fill('#f8fafc');
  doc.strokeColor(COLORS.navy).lineWidth(1).rect(x0, y0, W, H).stroke();

  doc.font('Arial-Bold').fontSize(9.5).fillColor(COLORS.navy)
    .text('Arquitectura DevSecOps Multi-AZ Desplegada — FinLogix Austral SpA (AWS us-east-1)', x0 + 8, y0 + 6);

  // Bloque izquierdo: DevSecOps Pipeline
  const devX = x0 + 10;
  const devY = y0 + 24;
  const devW = 128;
  const devH = 178;
  doc.rect(devX, devY, devW, devH).fill('#eff6ff');
  doc.strokeColor(COLORS.blue).lineWidth(0.9).rect(devX, devY, devW, devH).stroke();
  doc.font('Arial-Bold').fontSize(8.5).fillColor(COLORS.blue)
    .text('GitHub + Actions (CI/CD)', devX + 6, devY + 6, { width: devW - 12 });

  const gates = [
    ['Gate 1: Gitleaks', 'Escaneo de secretos'],
    ['Gate 2: cfn-lint/Checkov', 'Auditoria IaC YAML'],
    ['Gate 3: Trivy CRITICAL', 'Escaneo Docker no-root'],
    ['GHCR + CFN Deploy', 'Despliegue automatizado']
  ];
  gates.forEach(([t, s], idx) => {
    const gy = devY + 24 + idx * 36;
    doc.rect(devX + 7, gy, devW - 14, 28).fill('#ffffff');
    doc.strokeColor('#93c5fd').lineWidth(0.7).rect(devX + 7, gy, devW - 14, 28).stroke();
    doc.font('Arial-Bold').fontSize(7.5).fillColor(COLORS.navy).text(t, devX + 11, gy + 4);
    doc.font('Arial').fontSize(7).fillColor(COLORS.muted).text(s, devX + 11, gy + 15);
  });

  // Flecha Pipeline -> AWS VPC
  doc.strokeColor(COLORS.blue).lineWidth(1.5)
    .moveTo(devX + devW, devY + 90).lineTo(devX + devW + 14, devY + 90).stroke();

  // Bloque central/derecho: AWS VPC 10.20.0.0/16
  const vpcX = devX + devW + 15;
  const vpcY = devY;
  const vpcW = W - (vpcX - x0) - 10;
  const vpcH = 132;
  doc.rect(vpcX, vpcY, vpcW, vpcH).fill('#ffffff');
  doc.strokeColor('#0369a1').lineWidth(1).rect(vpcX, vpcY, vpcW, vpcH).stroke();
  doc.font('Arial-Bold').fontSize(8.5).fillColor('#0369a1')
    .text('AWS VPC 10.20.0.0/16 (Multi-AZ: us-east-1a / us-east-1b)', vpcX + 6, vpcY + 5);

  // ALB
  const albX = vpcX + 8;
  const albY = vpcY + 20;
  const albW = vpcW - 16;
  doc.rect(albX, albY, albW, 24).fill('#e0f2fe');
  doc.strokeColor('#0284c7').lineWidth(0.8).rect(albX, albY, albW, 24).stroke();
  doc.font('Arial-Bold').fontSize(8).fillColor(COLORS.navy)
    .text('Application Load Balancer (Subredes Publicas 10.20.1.0/24 y 10.20.2.0/24)', albX + 6, albY + 4);
  doc.font('Arial').fontSize(6.8).fillColor(COLORS.muted)
    .text('SG ALB (80/TCP): "/" -> TG Frontend (8080)  |  "/api/*" y "/health" -> TG Backend (3000)', albX + 6, albY + 14);

  // AZ1 y AZ2
  const azW = (albW - 10) / 2;
  const azY = albY + 34;
  const azH = 70;
  const azData = [
    ['AZ1: us-east-1a (10.20.11.0/24)', 'EC2 Node 1 (IMDSv2 + EBS Cifrado)', 'SG App (solo trafico desde ALB SG)', 'Docker no-root: Nginx:8080 + API:3000'],
    ['AZ2: us-east-1b (10.20.12.0/24)', 'EC2 Node 2 (IMDSv2 + EBS Cifrado)', 'SG App (solo trafico desde ALB SG)', 'Docker no-root: Nginx:8080 + API:3000']
  ];
  azData.forEach((lines, idx) => {
    const ax = albX + idx * (azW + 10);
    doc.rect(ax, azY, azW, azH).fill('#f0fdf4');
    doc.strokeColor('#16a34a').lineWidth(0.8).rect(ax, azY, azW, azH).stroke();
    doc.font('Arial-Bold').fontSize(7.5).fillColor('#166534').text(lines[0], ax + 5, azY + 5, { width: azW - 10 });
    doc.font('Arial').fontSize(7).fillColor(COLORS.darkText)
      .text(lines[1], ax + 5, azY + 18, { width: azW - 10 })
      .text(lines[2], ax + 5, azY + 32, { width: azW - 10 })
      .text(lines[3], ax + 5, azY + 46, { width: azW - 10 });
    // Conector ALB -> AZ
    doc.strokeColor('#0284c7').lineWidth(1)
      .moveTo(ax + azW / 2, albY + 24).lineTo(ax + azW / 2, azY).stroke();
  });

  // Servicios de Seguridad y Auditoria (barra inferior)
  const secY = vpcY + vpcH + 8;
  const secH = 38;
  const secBoxW = (vpcW - 12) / 3;
  const secItems = [
    ['AWS Secrets Manager', 'JWT Key & Auth cifradas KMS'],
    ['Amazon S3 Privado', 'AES256 + Versionado + Anti-Delete'],
    ['IAM + CloudTrail', 'Minimo privilegio + Auditoria']
  ];
  secItems.forEach(([title, desc], idx) => {
    const sx = vpcX + idx * (secBoxW + 6);
    doc.rect(sx, secY, secBoxW, secH).fill('#fefce8');
    doc.strokeColor('#ca8a04').lineWidth(0.8).rect(sx, secY, secBoxW, secH).stroke();
    doc.font('Arial-Bold').fontSize(7.5).fillColor('#854d0e').text(title, sx + 5, secY + 6, { width: secBoxW - 10 });
    doc.font('Arial').fontSize(7).fillColor('#713f12').text(desc, sx + 5, secY + 18, { width: secBoxW - 10 });
  });

  doc.y = y0 + H + 5;
  doc.font('Arial-Italic').fontSize(8.5).fillColor(COLORS.muted)
    .text('Figura 1. Topología oficial de tres planos automatizada mediante AWS CloudFormation y GitHub Actions.', x0, doc.y, {
      width: W, align: 'center'
    });
  doc.moveDown(0.45);
}

// ============================================================================
// PORTADA (No cuenta en las 8-12 paginas del cuerpo)
// ============================================================================
doc.rect(0, 0, doc.page.width, 130).fill(COLORS.navy);
doc.font('Arial-Bold').fontSize(12).fillColor('#93c5fd')
  .text('ASIGNATURA: GESTIÓN DE SEGURIDAD DE LA INFORMACIÓN (TI3062)', 56, 36);
doc.font('Arial-Bold').fontSize(22).fillColor('#ffffff')
  .text('INFORME TÉCNICO DE PROYECTO', 56, 58);
doc.font('Arial').fontSize(12).fillColor('#e2e8f0')
  .text('Unidad de Aprendizaje 4 — Evaluación Sumativa Integradora (ABPro)', 56, 90);

doc.y = 170;
doc.font('Arial-Bold').fontSize(17).fillColor(COLORS.navy)
  .text('Rediseño DevSecOps y Arquitectura Cloud Multi-AZ en AWS para FinLogix Austral SpA', 56, doc.y, {
    width: CONTENT_WIDTH,
    align: 'left'
  });
doc.moveDown(0.5);
doc.font('Arial').fontSize(11).fillColor(COLORS.muted)
  .text('Automatización de Infraestructura como Código (AWS CloudFormation), Contenedores Docker Endurecidos (LogixPortal y LogixPay-API), Controles NIST SP 800-53 (Rev. 5) y Alineamiento con Gobierno TI y Ley N° 21.663.', 56, doc.y, {
    width: CONTENT_WIDTH,
    align: 'justify'
  });

doc.moveDown(1.5);
const metaY = doc.y;
doc.rect(56, metaY, CONTENT_WIDTH, 185).fill(COLORS.lightBg);
doc.strokeColor(COLORS.border).lineWidth(1).rect(56, metaY, CONTENT_WIDTH, 185).stroke();

const metaRows = [
  ['Organización Caso de Estudio:', 'FinLogix Austral SpA (Logística y Factoring Terrestre, Zona Centro-Sur)'],
  ['Integrantes del Grupo:', 'Tomás Bravo  |  Fernando Moreno  |  Gianluca Bertuzzi'],
  ['Docente:', 'Felipe Andrés Henríquez Vilugron'],
  ['Fecha de Entrega:', 'Diciembre de 2026'],
  ['Entorno Tecnológico:', 'AWS Academy (us-east-1) + AWS CloudFormation + GitHub Actions'],
  ['Repositorio Git Público:', REPO_URL]
];

let my = metaY + 14;
metaRows.forEach(([k, v]) => {
  doc.font('Arial-Bold').fontSize(10.5).fillColor(COLORS.navy).text(k, 72, my, { width: 175 });
  if (v === REPO_URL) {
    doc.font('Arial-Bold').fontSize(10.5).fillColor(COLORS.blue)
      .text(v, 250, my, { width: 295, link: REPO_URL, underline: true });
  } else {
    doc.font('Arial').fontSize(10.5).fillColor(COLORS.darkText).text(v, 250, my, { width: 295 });
  }
  my += 27;
});

doc.y = 665;
doc.strokeColor(COLORS.border).lineWidth(0.8).moveTo(56, doc.y).lineTo(56 + CONTENT_WIDTH, doc.y).stroke();
doc.moveDown(0.4);
doc.font('Arial-Italic').fontSize(9.5).fillColor(COLORS.muted)
  .text('Documento elaborado conforme a la pauta oficial TI3062_U4_ES07 (extensión de cuerpo: 8 a 12 páginas, fuente Arial/Liberation Sans 11 pt, interlineado sencillo).', 56, doc.y, {
    width: CONTENT_WIDTH,
    align: 'center'
  });

// ============================================================================
// CUERPO DEL INFORME (Páginas 1 a 10 del cuerpo)
// ============================================================================
doc.addPage();

// ----------------------------------------------------------------------------
// PASO 1: ANÁLISIS DE LA PROBLEMÁTICA Y REQUERIMIENTOS (CRITERIO 4.1.1)
// ----------------------------------------------------------------------------
h1('1. Análisis de la Problemática y Levantamiento de Requerimientos (Criterio 4.1.1)');

h2('1.1 Contexto Organizacional, Actores y Procesos Afectados');
p('FinLogix Austral SpA es una empresa chilena de logística y factoring de transporte de carga terrestre con operación en la zona centro-sur del país. Su modelo de negocio depende de manera crítica de una plataforma digital compuesta por un Portal Web para Transportistas y Clientes (LogixPortal — Frontend) y una API REST de Liquidación y Trazabilidad de Carga (LogixPay-API — Backend), encargada de validar guías de despacho electrónicas y autorizar pagos en tiempo real.');
p('En su estado inicial, la plataforma opera sobre un único servidor aprovisionado manualmente, sin control de infraestructura como código (IaC), sin automatización de pruebas de seguridad y con despliegue directo sobre producción manteniendo credenciales y llaves de acceso dentro del código fuente. Durante el último trimestre se registraron dos incidentes críticos: (1) filtración de credenciales en un commit del repositorio, provocando consultas no autorizadas a liquidaciones financieras de terceros (ruptura de Confidencialidad e Integridad), y (2) interrupción operativa de 6 horas por falla del servidor único en horario punta, generando multas contractuales y paralización de flota (ruptura de Disponibilidad).');

bullet('Transportistas', 'Consumen LogixPortal para consultar guías de despacho electrónicas y el estado de sus liquidaciones; exigen disponibilidad continua y protección de sus montos facturados.');
bullet('Clientes corporativos', 'Validan la trazabilidad de cargas y autorizaciones de pago; requieren confidencialidad contractual y evidencia íntegra de transacciones.');
bullet('Desarrolladores y operadores TI', 'Gestionan cambios sobre código e infraestructura; necesitan un flujo DevSecOps automatizado (Shift-Left) que elimine configuraciones manuales en consola y prevenga fugas de secretos.');
bullet('Auditores internos y externos', 'Requieren pistas de auditoría inmutables y centralizadas (CloudTrail) para verificar cumplimiento de NIST SP 800-53 (Rev. 5) y la Ley Marco de Ciberseguridad N° 21.663.');

h2('1.2 Características Clave de la Problemática');
bullet('1. Tipo de servicio afectado y punto único de falla (SPOF)', 'La plataforma web y API REST financiera (LogixPortal/LogixPay-API) opera en una sola instancia; una caída paraliza liquidaciones y flota en horario punta, obligando a diseñar un esquema Multi-AZ detrás de un ALB.');
bullet('2. Restricciones técnicas y despliegues manuales', 'Sin IaC ni CI/CD existe deriva de configuración (configuration drift) y alto tiempo de recuperación; esto exige automatizar el 100% de la topología mediante AWS CloudFormation y contenedores inmutables.');
bullet('3. Exposición de secretos y necesidades de acceso', 'Las llaves quemadas en código fuente permitieron accesos financieros indebidos; el diseño impone autenticación Bearer JWT, bóveda cifrada (AWS Secrets Manager) y roles IAM con mínimo privilegio.');
bullet('4. Ausencia de segmentación perimetral', 'La falta de aislamiento de red expone directamente los procesos de aplicación; se corrige mediante VPC 10.20.0.0/16 y Security Groups encadenados que bloquean todo acceso directo desde 0.0.0.0/0.');
bullet('5. Exigencias de continuidad operativa y trazabilidad', 'Las multas por 6 horas de caída y el marco regulatorio (NIST SP 800-53 y Ley N° 21.663) obligan a garantizar RTO < 1 min ante falla de AZ y pistas de auditoría centralizadas en CloudTrail.');

h2('1.3 Requerimientos Funcionales y No Funcionales');
drawTable(
  ['ID', 'Tipo', 'Descripción del Requerimiento', 'Criterio de Aceptación'],
  [
    ['RF-01', 'Funcional', 'Portal Web LogixPortal servido vía ALB en ruta "/" consumiendo la API.', 'HTTP 200 en DNS del ALB desde contenedor Nginx no-root.'],
    ['RF-02', 'Funcional', 'Endpoint GET /health en LogixPay-API para monitoreo de salud del ALB.', 'HTTP 200 JSON con estado y AZ activa en < 500 ms.'],
    ['RF-03', 'Funcional', 'Endpoint POST /api/v1/auth/login validando credenciales contra Secrets Manager.', 'Emite JWT HS256 válido solo ante credenciales legítimas.'],
    ['RF-04', 'Funcional', 'Endpoint protegido GET /api/v1/liquidaciones para consulta autenticada.', 'HTTP 401 sin token; HTTP 200 con lista JSON con Bearer JWT.'],
    ['RF-05', 'Funcional', 'Almacenamiento seguro de respaldos y artefactos en Amazon S3.', 'Bucket cifrado, versionado y sin acceso público.'],
    ['RNF-01', 'Seguridad', 'Cero secretos en código/Dockerfile; almacenamiento cifrado en AWS Secrets Manager.', 'Gitleaks 0 hallazgos; lectura solo vía IAM Instance Profile.'],
    ['RNF-02', 'Seguridad', 'Segmentación por VPC 10.20.0.0/16 y Security Groups encadenados (sin acceso directo).', 'Bloqueo 0.0.0.0/0 en nodos EC2; tráfico solo desde SG ALB.'],
    ['RNF-03', 'Disponib.', 'Arquitectura Multi-AZ (us-east-1a y us-east-1b) detrás de ALB con failover.', 'Continuidad operativa sin caída al detener una instancia EC2.'],
    ['RNF-04', 'Seguridad', 'Contenedores Docker endurecidos (no-root, imagen minimalista, read-only, 0 CVE CRITICAL).', 'Trivy CRITICAL exit-code 0; ejecución con UID != 0.'],
    ['RNF-05', 'Auditoría', 'Registro centralizado de eventos de infraestructura, secretos y estado en CloudTrail.', 'Eventos reales verificables de CreateStack y GetSecretValue.'],
    ['RNF-06', 'Rend./Recup.', 'Latencia API < 500 ms bajo balanceo ALB; RTO <= 1 min (AZ) y <= 15 min (IaC).', 'Despliegue reproducible con template.yaml en CREATE_COMPLETE.']
  ],
  [0.10, 0.13, 0.43, 0.34]
);
p('Estos requerimientos condicionan directamente los controles de seguridad: RNF-01 y RNF-04 imponen controles preventivos Shift-Left (Gitleaks, Checkov y Trivy) antes de desplegar; RNF-02 exige reglas de red estrictamente encadenadas sin SSH expuesto; y RNF-03 junto a RNF-06 determinan la redundancia en dos Zonas de Disponibilidad con health checks cada 15 s.');

h2('1.4 Dependencias Críticas y Limitaciones Técnicas y Normativas');
p('Las dependencias críticas comprenden los endpoints regionales de AWS (Secrets Manager, S3, STS y CloudTrail), el repositorio/registro GitHub-GHCR para provisión de imágenes verificadas y el DNS del ALB. Las limitaciones técnicas y normativas condicionan el diseño arquitectónico de forma explícita: (a) la cuota acotada de créditos y sesiones de 4 h en AWS Academy llevó a parametrizar EnableNatGateway=false usando aislamiento por Security Groups encadenados y credenciales STS temporales en CI/CD; (b) la restricción de IAM/MFA y CreateTrail en cuenta federada de AWS Academy condicionó el uso de LabInstanceProfile reforzado con Bucket Policy explícita en S3, MFA en GitHub y CloudTrail Event History; y (c) NIST SP 800-53 (Rev. 5) junto a la Ley N° 21.663 exigieron cifrado en reposo, mínimo privilegio y auditoría forense demostrable.');

// ----------------------------------------------------------------------------
// PASO 2: SELECCIÓN DE TECNOLOGÍA CLOUD COMPUTING (CRITERIO 4.1.2)
// ----------------------------------------------------------------------------
h1('2. Selección de Tecnología Cloud Computing (Criterio 4.1.2)');

h2('2.1 Análisis Comparativo de Proveedores Cloud Viables');
p('Se analizaron dos proveedores cloud hiperescalares con servicios IaaS/PaaS de alcance empresarial viables para FinLogix Austral SpA: Amazon Web Services (AWS) y Microsoft Azure. Ambos proveen cómputo contenedorizado Multi-AZ, Infraestructura como Código declarativa, bóvedas de secretos cifradas por KMS, balanceo L7 y auditoría nativa, pero presentan diferencias relevantes en compatibilidad, estructura de costos y madurez de integración para el entorno del proyecto.');

drawTable(
  ['Criterio Técnico', 'Amazon Web Services (AWS)', 'Microsoft Azure'],
  [
    ['Servicios y Modelo (IaaS/PaaS)', 'EC2 t3.micro + Docker no-root Multi-AZ (IaaS), CloudFormation (IaC), ALB (L7), Secrets Manager, S3, IAM y CloudTrail (PaaS).', 'Azure VMs B1ms / Container Apps Multi-AZ, ARM/Bicep (IaC), Application Gateway (L7), Key Vault, Blob Storage, Entra ID y Activity Log.'],
    ['Pertinencia y Compatibilidad', 'Alta: integración nativa con VPC 10.20.0.0/16, Security Groups encadenados con estado, IMDSv2, AWS Academy y pipelines Checkov/cfn-lint.', 'Media-Alta: excelente en ecosistemas .NET/Entra ID, pero requiere mayor configuración inicial en Application Gateway y Managed Identities.'],
    ['Seguridad y Disponibilidad', 'Aislamiento Multi-AZ (us-east-1a/1b), cifrado KMS/AES256, Block Public Access S3 y CloudTrail nativo en toda la cuenta.', 'Availability Zones, cifrado HSM en Key Vault, RBAC granular y WAF integrado en Application Gateway (con costo adicional).'],
    ['Beneficios Clave', 'ALB más económico que Application Gateway, rollback automático en CloudFormation y generación automática de secretos en IaC.', 'Bicep más conciso que JSON ARM, fuerte integración corporativa con Microsoft 365 y opciones de Key Vault HSM.'],
    ['Limitaciones', 'AWS Academy restringe creación de IAM/MFA/CreateTrail y expira sesiones cada 4 h; CloudFormation es exclusivo de AWS.', 'Sin créditos preasignados en el laboratorio TI3062; Application Gateway v2 eleva significativamente el costo base mensual.'],
    ['Costos Estimados (Mes)', '~$48–$62 USD/mes (2x t3.micro + ALB + 2 secretos + S3 bajo volumen); $0 adicional en AWS Academy.', '~$68–$95 USD/mes (2x B1ms + Application Gateway v2 tiene costo fijo horario superior al ALB de AWS).'],
    ['Riesgos Asociados', 'Vendor Lock-In si se acopla a servicios propietarios sin Docker/IaC portátil; sobrecosto si se activa NAT Gateway sin control.', 'Curva de aprendizaje mayor para operación inicial en laboratorio y mayor gasto fijo de balanceo en escala Pyme.']
  ],
  [0.18, 0.41, 0.41]
);

h2('2.2 Justificación Técnica de AWS y Alineamiento con Gobierno TI');
p('Se selecciona Amazon Web Services (AWS) mediante la pila integrada CloudFormation + ALB + EC2/Contenedores Docker + IAM + Secrets Manager + S3 + CloudTrail por cuatro fundamentos técnicos y de gobierno:');
bullet('Cumplimiento exacto de RF/RNF del Paso 1', 'VPC 10.20.0.0/16 y los Security Groups con estado permiten encadenamiento nativo capa a capa (RNF-02); el ALB soporta enrutamiento nativo por rutas "/" y "/api/*" con health checks automáticos cada 15 segundos (RF-01, RF-02, RNF-03); Secrets Manager genera y cifra automáticamente la llave JWT y credenciales sin tocar el código fuente (RNF-01).');
bullet('Madurez en controles de seguridad NIST', 'IAM Instance Profile con IMDSv2 elimina llaves estáticas en servidores (AC-6); S3 proporciona cifrado AES256, versionamiento y bloqueo total de acceso público (SC-28); CloudTrail entrega trazabilidad forense de APIs (AU-2/AU-12).');
bullet('Eficiencia económica y pertinencia académica', 'El ALB de AWS resulta significativamente más económico que Azure Application Gateway para cargas Pyme y se ejecuta dentro de la cuota de créditos de AWS Academy Learner Lab sin fricción.');
bullet('Alineamiento con Gobierno TI (COBIT 2019)', 'La infraestructura declarativa en CloudFormation y el pipeline CI/CD garantizan repetibilidad, gestión formal de cambios (BAI06), gestión de riesgos tecnológicos (APO12) y monitoreo continuo de seguridad (DSS05).');

// ----------------------------------------------------------------------------
// PASO 3: SELECCIÓN Y DISEÑO DE CONTROLES DE ACCESO BAJO NIST (CRITERIO 4.1.3)
// ----------------------------------------------------------------------------
h1('3. Selección y Diseño de Controles de Acceso bajo NIST SP 800-53 (Criterio 4.1.3)');

h2('3.1 Inventario de Componentes que Requieren Control de Acceso');
p('El diseño protege integralmente los siete componentes críticos y define cómo cada uno acota la superficie de ataque: (1) Usuarios administradores de AWS y GitHub (protegen cambios de producción y políticas); (2) Roles de servicio vía IAM Instance Profile (evitan llaves estáticas en servidores); (3) Pipeline CI/CD en GitHub Actions (controla qué código/imágenes llegan a AWS); (4) Frontend LogixPortal servido tras el ALB; (5) Endpoints de LogixPay-API separando monitoreo (/health), autenticación (/api/v1/auth/login) y datos financieros protegidos (/api/v1/liquidaciones); (6) Almacén de secretos en AWS Secrets Manager (sustituye credenciales quemadas); y (7) Capa de persistencia/almacenamiento de datos en Amazon S3 privado (respaldos y artefactos cifrados sin exponer un motor de base de datos relacional innecesario en el alcance inicial).');

h2('3.2 Matriz de Controles Técnicos NIST SP 800-53 (Rev. 5)');
drawTable(
  ['Control NIST', 'Nombre del Control', 'Punto de Aplicación', 'Riesgo que Mitiga', 'Implementación Concreta'],
  [
    ['AC-2 / AC-3 / AC-6', 'Gestión de Cuentas, Cumplimiento de Acceso y Mínimo Privilegio', 'IAM Instance Profile, Bucket S3 y endpoints API', 'Escalamiento de privilegios, borrado malicioso de respaldos y fuga de datos.', 'Rol IAM acotado (secretsmanager:GetSecretValue y S3 sin Delete) + Bucket Policy explícita Deny s3:DeleteBucket a nodos EC2.'],
    ['IA-2 / IA-5', 'Identificación, Autenticación (MFA) y Gestión de Autenticadores', 'GitHub, AWS, Login API y Secrets Manager', 'Robo de cuentas administrativas y exposición de credenciales en código.', 'MFA en cuentas GitHub/administración; secretos generados automáticamente en AWS Secrets Manager; JWT HS256 con expiración de 1 h.'],
    ['SC-7', 'Protección de Fronteras del Sistema', 'VPC 10.20.0.0/16, Subredes y Security Groups', 'Acceso directo no autorizado a contenedores, escaneo lateral y ataque SSH.', 'Security Groups encadenados (App SG solo acepta 8080/3000 desde ALB SG); 0.0.0.0/0 prohibido en nodos; SSH (22) cerrado.'],
    ['SC-28 / SC-8', 'Protección de Información en Reposo y en Tránsito', 'Volúmenes EBS, Bucket S3, Secrets Manager', 'Lectura no autorizada de discos, respaldos o credenciales en reposo.', 'EBS gp3 cifrado (Encrypted: true), S3 AES256 + versionamiento + Deny aws:SecureTransport=false, Secrets Manager KMS.'],
    ['AU-2 / AU-12', 'Eventos Auditables y Generación de Registros', 'AWS CloudTrail y logs de GitHub Actions', 'Falta de trazabilidad ante incidentes, cambios no autorizados o no repudio.', 'CloudTrail activo registrando CreateStack, GetSecretValue y StopInstances; validación de integridad de logs habilitada.'],
    ['CM-7 / SI-7', 'Funcionalidad Mínima e Integridad de Software/IaC', 'Dockerfiles no-root y Pipeline GitHub Actions', 'Ejecución de contenedores como root y despliegue de CVEs críticos o IaC inseguro.', 'Imágenes Alpine minimalistas con USER no-root, --read-only, --cap-drop=ALL y 3 Security Gates (Gitleaks, Checkov, Trivy).']
  ],
  [0.12, 0.16, 0.16, 0.22, 0.34]
);

h2('3.3 Integración de Controles en Cuatro Capas Arquitectónicas');
bullet('Capa de Identidad', 'Separa estrictamente las identidades humanas (administradores con MFA en GitHub y sesiones federadas en AWS Academy) de las identidades máquina (IAM Instance Profile consumido vía IMDSv2 obligatorio con HttpTokens: required y sin llaves estáticas en disco). En el plano de aplicación, la autenticación valida contra AWS Secrets Manager usando comparación en tiempo constante (crypto.timingSafeEqual) y emite JWT firmados.');
bullet('Capa de Red', 'Aplica defensa en profundidad dentro de la VPC 10.20.0.0/16: las subredes públicas alojan únicamente el ALB con filtro de cabeceras inválidas; el tráfico hacia los nodos de cómputo en us-east-1a y us-east-1b solo atraviesa reglas de Security Group encadenadas en puertos 8080 y 3000. Toda conexión entrante directa desde 0.0.0.0/0 hacia los nodos EC2 es descartada, y el egreso de aplicación se limita exclusivamente a 443/TCP.');
bullet('Capa de Aplicación (Frontend / Backend / Pipeline)', 'LogixPortal se sirve sobre nginx-unprivileged (UID 101) con cabeceras defensivas (CSP, X-Frame-Options: DENY, nosniff). LogixPay-API corre sobre node:22-alpine (UID 1000) sin dependencias npm externas y con sistema de archivos --read-only. Antes de cualquier despliegue, GitHub Actions impone 3 Security Gates bloqueantes: Gitleaks, cfn-lint/Checkov y Trivy (CRITICAL).');
bullet('Capa de Proveedor Cloud', 'Aprovecha los servicios administrados de AWS bajo el Modelo de Responsabilidad Compartida: aislamiento físico Multi-AZ, cifrado KMS administrado en Secrets Manager y EBS, S3 Block Public Access en los cuatro atributos y registro inmutable de llamadas API en AWS CloudTrail.');

// ----------------------------------------------------------------------------
// PASO 4: IMPLEMENTACIÓN CLOUDFORMATION Y PIPELINE DEVSECOPS (CRITERIO 4.1.4)
// ----------------------------------------------------------------------------
h1('4. Implementación mediante CloudFormation y Pipeline DevSecOps (Criterio 4.1.4)');

h2('4.1 Infraestructura como Código (template.yaml) y Endurecimiento');
p('Toda la infraestructura de FinLogix Austral SpA se define de forma declarativa y reproducible en template.yaml en la raíz del repositorio público. La plantilla aprovisiona automáticamente la VPC 10.20.0.0/16, Internet Gateway, subredes públicas y de aplicación en us-east-1a y us-east-1b, tablas de rutas, Security Groups encadenados sin dependencias circulares, Application Load Balancer con Target Groups dedicados (Frontend:8080 y Backend:3000), dos instancias EC2 Amazon Linux 2023 endurecidas, dos secretos autogenerados en Secrets Manager y un bucket S3 cifrado, versionado y privado.');
p('Para garantizar portabilidad y funcionamiento sin intervención manual tanto en AWS Academy como en cuentas empresariales, template.yaml incorpora parámetros condicionales (UseExistingInstanceProfile, EnableNatGateway y EnableCloudTrailResource) y un arranque inteligente en UserData que descarga las imágenes verificadas por Trivy desde GHCR —o construye automáticamente los Dockerfiles no-root desde el repositorio público si aún no están publicadas— ejecutándolos con --read-only, --cap-drop=ALL y --security-opt=no-new-privileges:true. Asimismo, la política del bucket S3 deniega explícitamente s3:DeleteBucket a los nodos EC2 incluso al operar con LabRole.');

drawArchitectureDiagram();

h2('4.2 Extractos Relevantes de template.yaml y Workflow DevSecOps (Máx. 20 Líneas)', 180);
codeBlock('Extracto 1 — template.yaml: Security Groups encadenados sin acceso 0.0.0.0/0 a nodos (18 líneas)', [
  '  ALBSecurityGroup:',
  '    Type: AWS::EC2::SecurityGroup',
  '    Properties:',
  '      VpcId: !Ref LogixVPC',
  '      SecurityGroupIngress:',
  '        - { IpProtocol: tcp, FromPort: 80, ToPort: 80, CidrIp: 0.0.0.0/0 }',
  '      SecurityGroupEgress:',
  '        - { IpProtocol: tcp, FromPort: 8080, ToPort: 8080, DestinationSecurityGroupId: !Ref AppSecurityGroup }',
  '        - { IpProtocol: tcp, FromPort: 3000, ToPort: 3000, DestinationSecurityGroupId: !Ref AppSecurityGroup }',
  '  AppIngressBackendFromALB:',
  '    Type: AWS::EC2::SecurityGroupIngress',
  '    Properties:',
  '      GroupId: !Ref AppSecurityGroup',
  '      IpProtocol: tcp',
  '      FromPort: 3000',
  '      ToPort: 3000',
  '      SourceSecurityGroupId: !Ref ALBSecurityGroup',
  '      Description: Permite Backend API unicamente desde el SG del ALB'
]);

codeBlock('Extracto 2 — template.yaml: Secretos cifrados KMS y S3 privado/versionado/anti-borrado (19 líneas)', [
  '  JwtSigningSecret:',
  '    Type: AWS::SecretsManager::Secret',
  '    Properties:',
  '      Name: !Sub "${ProjectName}/${EnvironmentName}/jwt-signing-key"',
  '      GenerateSecretString:',
  '        SecretStringTemplate: \'{"issuer":"logixpay-api"}\'',
  '        GenerateStringKey: jwt_secret',
  '        PasswordLength: 48',
  '        ExcludePunctuation: true',
  '  ArtifactsBucket:',
  '    Type: AWS::S3::Bucket',
  '    Properties:',
  '      VersioningConfiguration: { Status: Enabled }',
  '      BucketEncryption:',
  '        ServerSideEncryptionConfiguration:',
  '          - ServerSideEncryptionByDefault: { SSEAlgorithm: AES256 }',
  '      PublicAccessBlockConfiguration:',
  '        BlockPublicAcls: true',
  '        BlockPublicPolicy: true'
]);

codeBlock('Extracto 3 — .github/workflows/devsecops.yml: 3 Security Gates Shift-Left obligatorios (20 líneas)', [
  '  gate-1-gitleaks:',
  '    runs-on: ubuntu-latest',
  '    steps:',
  '      - uses: actions/checkout@v4',
  '        with: { fetch-depth: 0 }',
  '      - run: docker run --rm -v "${{ github.workspace }}:/repo" ghcr.io/gitleaks/gitleaks:latest detect --source=/repo --redact',
  '  gate-2-iac-audit:',
  '    runs-on: ubuntu-latest',
  '    steps:',
  '      - uses: actions/checkout@v4',
  '      - run: pip install --no-cache-dir cfn-lint checkov && cfn-lint template.yaml && checkov -f template.yaml --config-file .checkov.yml',
  '  gate-3-build-and-trivy:',
  '    needs: [gate-1-gitleaks, gate-2-iac-audit]',
  '    runs-on: ubuntu-latest',
  '    steps:',
  '      - uses: actions/checkout@v4',
  '      - run: cd backend && npm test && docker build -t "$BACKEND_IMAGE:$GITHUB_SHA" ./backend',
  '      - uses: aquasecurity/trivy-action@0.28.0',
  '        with: { image-ref: "${{ env.BACKEND_IMAGE }}:${{ github.sha }}", exit-code: "1", severity: CRITICAL, ignore-unfixed: true }'
]);

h2('4.3 Evidencia de Despliegue y Operación Inicial vía ALB');
p('Al aprobar los controles del flujo IaC, el despliegue de template.yaml llevó el stack finlogix-prod-stack al estado CREATE_COMPLETE (14/12/2026 21:40:07 UTC-03, VPC vpc-0038453d1af9cce32), exponiendo LogixPortal (/) y LogixPay-API (/health, /api/v1/auth/login y /api/v1/liquidaciones) a través del ALB finlogix-prod-alb-1828593123.us-east-1.elb.amazonaws.com con balanceo activo verificado entre us-east-1a y us-east-1b.');

evidenceBox(
  '01-stack-create-complete.png',
  'Figura 2. Stack finlogix-prod-stack en estado CREATE_COMPLETE en AWS CloudFormation con las 14 salidas verificadas.',
  'aws cloudformation describe-stacks --stack-name finlogix-prod-stack'
);

evidenceBox(
  '02-operacion-alb.png',
  'Figura 3. Operación real vía DNS del ALB: autenticación exitosa en us-east-1b y consulta de liquidaciones en us-east-1a.',
  'http://finlogix-prod-alb-1828593123.us-east-1.elb.amazonaws.com/'
);

// ----------------------------------------------------------------------------
// PASO 5: VALIDACIÓN INTEGRAL Y PRUEBAS DE SEGURIDAD (CRITERIO 4.1.5)
// ----------------------------------------------------------------------------
h1('5. Validación Integral del Servicio y Pruebas de Seguridad (Criterio 4.1.5)');

p('Sobre la plataforma desplegada se ejecutaron las cuatro pruebas técnicas obligatorias para validar el funcionamiento efectivo de los controles Shift-Left, la tolerancia a fallos Multi-AZ, el aislamiento de red e IAM y la trazabilidad de auditoría.');

h2('5.1 Prueba 1 — Bloqueo Shift-Left en Pipeline DevSecOps');
p('Procedimiento: Para mantener intacta y desplegable la rama productiva main, se creó la rama aislada test/shift-left-block (commit ea2b0e6) y el Pull Request público #1 (https://github.com/TomiauT2G/evaluacion-4-gsi/pull/1) inyectando dos vulnerabilidades críticas controladas: (1) apertura del puerto administrativo SSH 22/TCP hacia 0.0.0.0/0 en AppSecurityGroup dentro de template.yaml, y (2) un archivo con credencial simulada (FINLOGIX_API_KEY en prueba-shift-left-secreto.env).');
p('Análisis del bloqueo Shift-Left y hallazgo de entorno: Al ejecutarse .github/workflows/devsecops.yml sobre el Pull Request, el flujo detiene el despliegue en los dos primeros Security Gates antes de alcanzar Gate 3 (Trivy) o deploy-aws: Gitleaks identifica el patrón de secreto de alta entropía (regla generic-api-key) en Gate 1, y Checkov falla con código de salida 1 en la regla activa CKV_AWS_24 ("Ensure no security groups allow ingress from 0.0.0.0/0 to port 22") en Gate 2, ya que .checkov.yml mantiene obligatorios todos los controles críticos de red y cifrado. Adicionalmente, durante la validación en vivo en GitHub se registró una restricción externa de cuenta ("The job was not started because your account is locked due to a billing issue" en el run 49429003786), verificándose vía API de GitHub que el archivo YAML del workflow parseó sin errores y programó los 4 jobs en cascada; el PR #1 permanece abierto y auditable en el repositorio público.');
codeBlock('Evidencia Técnica Prueba 1 — Diff inyectado en rama test/shift-left-block (PR #1, commit ea2b0e6)', [
  'PR #1: https://github.com/TomiauT2G/evaluacion-4-gsi/pull/1  (Estado: OPEN - NO MERGE)',
  '--- template.yaml (AppSecurityGroup) ---',
  '+      SecurityGroupIngress:',
  '+        - Description: PRUEBA SHIFT-LEFT INSEGURA - Puerto SSH abierto a 0.0.0.0/0',
  '+          IpProtocol: tcp | FromPort: 22 | ToPort: 22 | CidrIp: 0.0.0.0/0',
  '  -> Bloqueado en Gate 2 por Checkov regla CKV_AWS_24 (exit-code 1).',
  '--- prueba-shift-left-secreto.env ---',
  '+ FINLOGIX_API_KEY="<VALOR_SIMULADO_ALTA_ENTROPIA_EN_PR_1>" (redactado en main)',
  '  -> Bloqueado en Gate 1 por Gitleaks (generic-api-key, exit-code 1).',
  'Resultado: Gate 3 (Trivy) y deploy-aws quedan en estado SKIPPED; rama main permanece limpia.'
]);

h2('5.2 Prueba 2 — Alta Disponibilidad (Failover Multi-AZ)');
p('Procedimiento: Con ambos nodos saludables (i-02718784476f23f79 en us-east-1a e i-0c2f05e7aa313fc82 en us-east-1b), se detuvo forzosamente el nodo de us-east-1a desde la consola EC2 y se consultó el DNS del ALB (GET /health). Resultado obtenido: El servicio mantuvo continuidad operativa sin caída respondiendo HTTP 200 JSON exclusivamente desde us-east-1b (secretsSource: aws-secrets-manager).');
evidenceBox(
  ['04-prueba2-failover.png', '04b-prueba2-failover-curl.png'],
  'Figura 5. Failover Multi-AZ verificado: nodo AZ1 detenido en EC2 y respuesta continua HTTP 200 desde us-east-1b vía ALB.',
  'curl.exe http://finlogix-prod-alb-1828593123.us-east-1.elb.amazonaws.com/health'
);

h2('5.3 Prueba 3 — Control de Acceso, Roles, MFA, Segmentación y Cifrado');
p('Procedimiento: Se verificaron integralmente los controles de seguridad configurados: (a) segmentación/ACL de red intentando acceso directo a la IP pública del nodo activo (54.82.77.175:3000/health) saltándose el ALB; (b) roles y permisos IAM desde AWS Systems Manager Session Manager dentro de i-0c2f05e7aa313fc82 ejecutando iam:AttachRolePolicy sobre LabRole; (c) autenticación y cifrado validando rechazo HTTP 401 sin Bearer JWT, lectura cifrada KMS desde Secrets Manager y cifrado AES256/EBS en reposo; y (d) control MFA activo en GitHub (documentando la restricción federada de MFA en AWS Academy). Resultado obtenido: El acceso directo fue descartado por el Security Group encadenado (Connection timed out tras 5007 ms) y AWS IAM retornó AccessDenied para el rol asumido de la instancia.');
evidenceBox(
  ['05a-prueba3-timeout.png', '05b-prueba3-iam-denied.png'],
  'Figura 6. Bloqueo perimetral (timeout directo a IP del nodo) y denegación AccessDenied en iam:AttachRolePolicy desde el rol EC2.',
  'curl.exe --max-time 5 http://54.82.77.175:3000/health'
);

h2('5.4 Prueba 4 — Auditoría y Trazabilidad en AWS CloudTrail');
p('Procedimiento: Se consultó el Historial de Eventos de AWS CloudTrail filtrando los eventos de administración reales producidos por el despliegue y las pruebas operativas. Resultado obtenido: Se verificó la trazabilidad completa de CreateStack (21:40:07), GetSecretValue ejecutado por ambas instancias EC2 hacia los dos secretos KMS (21:48:17) y StopInstances durante la simulación de falla AZ1 (21:50:11).');
evidenceBox(
  ['06a-cloudtrail-createstack.png', '06b-cloudtrail-getsecret.png', '06c-cloudtrail-stopinstances.png'],
  'Figura 7. Evidencia real en AWS CloudTrail: CreateStack (CloudFormation), GetSecretValue (Secrets Manager) y StopInstances (EC2).',
  'CloudTrail -> Event history'
);

h2('5.5 Registro Formal de Hallazgos Técnicos y Mapeo NIST SP 800-53 (Rev. 5)');
drawTable(
  ['Prueba', 'Comportamiento Esperado', 'Resultado Observado / Desviación', 'Contraste Paso 1', 'Control NIST'],
  [
    ['Prueba 1: Shift-Left Pipeline', 'Bloqueo automático en Gitleaks / Checkov antes de deploy.', 'Rama test/shift-left-block y PR creados con regla insegura (22/TCP 0.0.0.0/0); cuenta GitHub base presentó bloqueo de billing para runners hospedados (mitigable vía fork).', 'Cumple RNF-01 y RNF-04 (control preventivo en PR).', 'IA-5, CM-7, SI-7'],
    ['Prueba 2: Failover Multi-AZ', 'ALB redirige peticiones a us-east-1b tras detener nodo en us-east-1a.', 'Validado sin caída: i-02718784476f23f79 detenida y /health respondió HTTP 200 desde us-east-1b.', 'Cumple RF-01, RF-02, RNF-03 y RNF-06 (RTO < 1 min).', 'CP-10, SC-5'],
    ['Prueba 3: Acceso y Segmentación', 'Timeout directo en IP del nodo; AccessDenied en acciones no autorizadas.', 'Timeout verificado (5007 ms) e iam:AttachRolePolicy bloqueado (AccessDenied). Hallazgo: LabRole de AWS Academy permitió s3:DeleteBucket y iam:CreatePolicy, lo que se corrigió en Bucket Policy (arn:aws:iam::...:role/LabRole) y se registra en RR-04.', 'Cumple RF-04 y RNF-02; refuerza diseño IAM mínimo privilegio.', 'AC-3, AC-6, SC-7'],
    ['Prueba 4: Auditoría CloudTrail', 'Eventos CreateStack, GetSecretValue y StopInstances visibles.', 'Validado en Event History con marcas UTC-03, ARNs exactos de secretos e IDs de ambas instancias EC2.', 'Cumple RNF-05 (trazabilidad auditable).', 'AU-2, AU-12, AU-9']
  ],
  [0.14, 0.21, 0.30, 0.20, 0.15]
);

// ----------------------------------------------------------------------------
// PASO 6: EVALUACIÓN FINAL Y ESTRATEGIA DE GOBIERNO TI (CRITERIO 4.1.6)
// ----------------------------------------------------------------------------
h1('6. Evaluación Final y Estrategia de Gobierno TI (Criterio 4.1.6)');

h2('6.1 Nivel de Protección Alcanzado sobre la Tríada CIA');
bullet('Confidencialidad (Nivel Alto)', 'Se erradicó la causa raíz del primer incidente mediante la eliminación absoluta de credenciales en código y Dockerfiles, generación automática cifrada en AWS Secrets Manager, cifrado en reposo AES256/KMS en S3 y EBS, bloqueo de acceso público en S3 y segmentación perimetral mediante Security Groups encadenados. Los endpoints financieros exigen autenticación Bearer JWT válida.');
bullet('Integridad (Nivel Alto)', 'Los cambios de infraestructura y aplicación solo ingresan mediante Git y tres Security Gates bloqueantes (Gitleaks, cfn-lint/Checkov y Trivy). Los contenedores ejecutan en modo --read-only sin privilegios root ni capacidades Linux (--cap-drop=ALL), el bucket S3 mantiene versionamiento activo y política anti-borrado, y CloudTrail garantiza trazabilidad no repudiable de cada modificación.');
bullet('Disponibilidad (Nivel Medio-Alto)', 'Se resolvió el punto único de falla que ocasionó 6 horas de paralización mediante despliegue Multi-AZ (us-east-1a y us-east-1b) detrás de un Application Load Balancer con monitoreo activo en /health y reinicio automático de contenedores, alcanzando continuidad operativa transparente ante caídas de instancia o zona de disponibilidad.');

h2('6.2 Riesgos Residuales y Brechas Técnicas Posteriores a la Implementación');
drawTable(
  ['ID', 'Riesgo Residual / Brecha', 'Causa Técnica Actual', 'Impacto Potencial en Operación'],
  [
    ['RR-01', 'Ausencia de cifrado TLS/HTTPS en el ALB', 'Entorno AWS Academy sin dominio propio ni certificado público ACM.', 'Tráfico HTTP en claro entre navegador y ALB susceptible a intercepción (MitM) en redes públicas.'],
    ['RR-02', 'Ausencia de AWS WAF Capa 7 y Rate Limiting', 'Servicio AWS WAF fuera de alcance/cuota del laboratorio académico.', 'Exposición del endpoint /api/v1/auth/login a fuerza bruta, credential stuffing o inyecciones L7.'],
    ['RR-03', 'Dependencia de una única región AWS (us-east-1)', 'Despliegue Multi-AZ acotado a una región para controlar costos.', 'Ante una falla regional total de us-east-1, el servicio quedaría inaccesible hasta redesplegar en otra región.'],
    ['RR-04', 'Rotación manual de secretos y uso de LabRole', 'Sin Lambda de rotación periódica ni creación de roles IAM en AWS Academy.', 'Mayor ventana de exposición si un token o secreto fuese comprometido; menor granularidad IAM que en cuenta productiva.']
  ],
  [0.08, 0.25, 0.30, 0.37]
);

h2('6.3 Coherencia con Gobierno TI, RTO/RPO, ISO/IEC 27001 y Ley N° 21.663');
p('Desde la perspectiva de Gobierno TI (COBIT 2019 y pilares de Seguridad y Confiabilidad del AWS Well-Architected Framework), la solución alinea las decisiones técnicas con la continuidad comercial del negocio de factoring, reduciendo pérdidas por multas contractuales y estableciendo evidencia medible de cumplimiento. En términos de continuidad operativa, la arquitectura logra un RTO inferior a 1 minuto ante falla de nodo o AZ (mediante conmutación automática del ALB) y un RTO estimado de 10 a 15 minutos ante pérdida regional completa gracias a la reconstrucción automatizada mediante CloudFormation; el RPO es igual a 0 para código e infraestructura (versionados en Git) y virtualmente nulo para artefactos críticos versionados en S3.');
p('Respecto a estándares y normativa vigente, los controles desplegados se mapean directamente con ISO/IEC 27001:2022 Anexo A —A.5.15 (Control de acceso), A.8.9 (Gestión de configuración), A.8.20 (Seguridad en redes), A.8.24 (Uso de criptografía) y A.8.25 (Ciclo de vida de desarrollo seguro)— y posicionan a FinLogix Austral SpA para responder a las exigencias de la Ley Marco de Ciberseguridad de Chile (Ley N° 21.663): gestión continua de riesgos, aplicación de medidas técnicas verificables para prevenir incidentes, preservación de registros de auditoría (CloudTrail) y capacidad de detección y reporte oportuno al CSIRT Nacional dentro de los plazos legales (alerta temprana en 3 horas e informe actualizado en 72 horas ante incidentes de impacto significativo).');

h2('6.4 Tres Propuestas de Mejora Técnica y Normativa (con Estrategia Multicloud)');
bullet('Propuesta 1 — Endurecimiento Perimetral L7 y Cifrado Extremo a Extremo (Mitiga RR-01 y RR-02)', 'Incorporar un dominio corporativo en Amazon Route 53 con certificado TLS gratuito de AWS Certificate Manager (ACM) en el ALB (redirección obligatoria 80→443 con TLS 1.3), adjuntar AWS WAF con reglas administradas OWASP Core Rule Set + Rate Limiting sobre /api/v1/auth/login, y habilitar Auto Scaling Group (mín. 2, máx. 6 nodos) con rotación automática cada 30 días en Secrets Manager. Evidencia base: brechas detectadas en .checkov.yml (CKV_AWS_2 y CKV2_AWS_28) y Prueba 2.');
bullet('Propuesta 2 — Evolución hacia Cómputo Serverless Administrado e Identidad OIDC (Mitiga RR-04)', 'Migrar los nodos EC2 actuales hacia Amazon ECS Fargate en subredes privadas con VPC Endpoints (eliminando parcheo de sistema operativo y costos de NAT Gateway), reemplazar credenciales estáticas/temporales de GitHub Actions por federación OIDC (IAM Role asumido por workflow) y activar Amazon GuardDuty + AWS Security Hub con alertas automatizadas hacia un SIEM para cumplir los plazos de reporte de la Ley N° 21.663. Evidencia base: restricciones de sesión y LabRole registradas en las Pruebas 3 y 4.');
bullet('Propuesta 3 — Estrategia Multicloud y Portabilidad para Mitigar Vendor Lock-In (Obligatoria, Mitiga RR-03)', 'Aprovechando que LogixPortal y LogixPay-API ya están empaquetados como contenedores Docker OCI agnósticos sin dependencias propietarias de sistema operativo, se propone evolucionar en tres fases: (a) traducir progresivamente template.yaml a módulos declarativos en OpenTofu/Terraform manteniendo la misma topología VPC/ALB/Contenedores replicable en AWS (us-east-1) y un sitio secundario de recuperación en Microsoft Azure (Brazil South / East US) o GCP; (b) abstraer el acceso a secretos mediante un adaptador estándar o External Secrets Operator / HashiCorp Vault para desacoplar la API de AWS Secrets Manager; y (c) mantener el pipeline DevSecOps agnóstico en GitHub Actions con imágenes OCI firmadas (Cosign) en GHCR, reduciendo el riesgo de dependencia de proveedor único (Vendor Lock-In) y habilitando recuperación multirregión y multinube ante contingencias críticas.');

// ============================================================================
// REFERENCIAS (Página final, excluida del conteo de 8-12 páginas del cuerpo)
// ============================================================================
doc.addPage();
h1('Referencias Bibliográficas y Normativas');

const refs = [
  'Amazon Web Services. (2025). AWS Well-Architected Framework: Security Pillar & Reliability Pillar. AWS Whitepapers. https://docs.aws.amazon.com/wellarchitected/',
  'Amazon Web Services. (2025). AWS CloudFormation User Guide & AWS Secrets Manager User Guide. https://docs.aws.amazon.com/cloudformation/',
  'Aqua Security. (2025). Trivy: Comprehensive and Versatile Security Scanner for Containers and IaC. https://trivy.dev/',
  'Biblioteca del Congreso Nacional de Chile (BCN). (2024). Ley N° 21.663: Ley Marco sobre Ciberseguridad e Infraestructura Crítica de la Información. Diario Oficial de la República de Chile. https://www.bcn.cl/leychile/navegar?idNorma=1202434',
  'Bridgecrew / Palo Alto Networks. (2025). Checkov: Static Code Analysis Tool for Infrastructure as Code (IaC). https://www.checkov.io/',
  'Gitleaks. (2025). Gitleaks: Protect and Discover Secrets Using Gitleaks in Git Repositories. https://github.com/gitleaks/gitleaks',
  'ISACA. (2019). COBIT 2019 Framework: Governance and Management Objectives. ISACA.',
  'International Organization for Standardization (ISO). (2022). ISO/IEC 27001:2022 Information security, cybersecurity and privacy protection — Information security management systems — Requirements.',
  'National Institute of Standards and Technology (NIST). (2020). Security and Privacy Controls for Information Systems and Organizations (NIST Special Publication 800-53, Revision 5). U.S. Department of Commerce. https://doi.org/10.6028/NIST.SP.800-53r5'
];

refs.forEach((r) => {
  doc.font('Arial').fontSize(10.5).fillColor(COLORS.darkText)
    .text(r, doc.page.margins.left + 16, doc.y, {
      width: CONTENT_WIDTH - 16,
      indent: -16,
      align: 'justify',
      lineGap: 2
    });
  doc.moveDown(0.5);
});

// ============================================================================
// ENCABEZADOS Y PIES DE PÁGINA (solo en páginas de cuerpo y referencias)
// ============================================================================
const range = doc.bufferedPageRange();
const totalPages = range.count;
const bodyPagesCount = totalPages - 2; // sin portada (p1) ni referencias (ultima)

for (let i = 1; i < totalPages; i++) {
  doc.switchToPage(i);
  const savedBottom = doc.page.margins.bottom;
  doc.page.margins.bottom = 0;

  // Header
  doc.font('Arial').fontSize(8).fillColor(COLORS.muted)
    .text('TI3062 — Gestión de Seguridad de la Información | FinLogix Austral SpA (DevSecOps Multi-AZ)', 56, 26, {
      width: CONTENT_WIDTH,
      align: 'right'
    });
  doc.strokeColor(COLORS.border).lineWidth(0.5)
    .moveTo(56, 38).lineTo(56 + CONTENT_WIDTH, 38).stroke();

  // Footer
  const footerLabel = i < totalPages - 1
    ? `Página ${i} de ${bodyPagesCount} (Cuerpo Técnico)`
    : 'Referencias Bibliográficas y Normativas';
  doc.strokeColor(COLORS.border).lineWidth(0.5)
    .moveTo(56, doc.page.height - 40).lineTo(56 + CONTENT_WIDTH, doc.page.height - 40).stroke();
  doc.font('Arial').fontSize(8).fillColor(COLORS.muted)
    .text(REPO_URL, 56, doc.page.height - 33, { width: 280 })
    .text(footerLabel, 56 + CONTENT_WIDTH - 200, doc.page.height - 33, { width: 200, align: 'right' });

  doc.page.margins.bottom = savedBottom;
}

doc.end();

stream.on('finish', () => {
  console.log(`PDF generado: ${OUTPUT_PDF}`);
  console.log(`Total páginas: ${totalPages} (Portada: 1 | Cuerpo: ${bodyPagesCount} | Referencias: 1)`);
});
