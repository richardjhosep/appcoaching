import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { createTransport, type Transporter } from 'nodemailer';
import { COACHNEXUS_LOGO_BASE64 } from './assets/logo-base64';
import {
  LOGO_CID,
  renderButton,
  renderEmailLayout,
} from './templates/email-layout';

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function formatFechaHora(iso: string): string {
  return new Date(iso).toLocaleString('es-CL', {
    dateStyle: 'medium',
    timeStyle: 'short',
  });
}

function renderInfoBox(label: string, content: string): string {
  return `
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f1ebdd;border:1px solid #e4dcc9;border-radius:8px;margin:0 0 8px;">
      <tr>
        <td style="padding:16px 20px;font-size:14px;line-height:1.6;">
          <span style="color:#6b6b6b;">${label}</span><br>
          ${content}
        </td>
      </tr>
    </table>
  `;
}

function renderFallbackLink(url: string): string {
  return `
    <p style="margin:0;font-size:13px;line-height:1.6;color:#6b6b6b;">
      Si el botón no funciona, copia y pega este enlace en tu navegador:<br>
      <a href="${escapeHtml(url)}" style="color:#1d6a49;">${escapeHtml(url)}</a>
    </p>
  `;
}

@Injectable()
export class EmailService {
  private readonly logger = new Logger(EmailService.name);
  private readonly transporter: Transporter | null;
  private readonly from: string | undefined;

  constructor(private readonly config: ConfigService) {
    const user = this.config.get<string>('smtp.user');
    const pass = this.config.get<string>('smtp.pass');
    const from = this.config.get<string>('smtp.from');
    this.from = from ? `"CoachNexus (no-reply)" <${from}>` : undefined;

    if (!user || !pass) {
      this.logger.warn(
        'SMTP_USER/SMTP_PASS no configurados — los correos no se enviarán (solo quedan disponibles en pantalla).',
      );
      this.transporter = null;
      return;
    }

    const port = this.config.get<number>('smtp.port') ?? 587;
    this.transporter = createTransport({
      host: this.config.get<string>('smtp.host'),
      port,
      secure: port === 465,
      auth: { user, pass },
    });
  }

  async sendTemporaryPassword(options: {
    to: string;
    nombre?: string | null;
    temporaryPassword: string;
    loginUrl: string;
    guideUrl?: string;
  }): Promise<void> {
    const nombre = options.nombre ? escapeHtml(options.nombre) : null;
    const saludo = nombre
      ? `¡Bienvenido/a a CoachNexus, ${nombre}!`
      : '¡Bienvenido/a a CoachNexus!';
    const intro =
      'Gracias por confiar en nosotros para acompañar tu proceso de coaching. Ya creamos tu cuenta y está lista para que ingreses.';
    const subject = 'Bienvenido/a a CoachNexus — tu cuenta ya está lista';

    const body = `
      <h1 style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-weight:500;font-size:24px;color:#121212;">${saludo}</h1>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;">
        ${intro}
      </p>
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background-color:#f1ebdd;border:1px solid #e4dcc9;border-radius:8px;margin:0 0 8px;">
        <tr>
          <td style="padding:16px 20px;font-size:14px;line-height:1.9;">
            <span style="color:#6b6b6b;">Usuario</span><br>
            <strong>${escapeHtml(options.to)}</strong><br><br>
            <span style="color:#6b6b6b;">Contraseña temporal</span><br>
            <strong style="font-family:'IBM Plex Mono',monospace;letter-spacing:0.5px;">${escapeHtml(options.temporaryPassword)}</strong>
          </td>
        </tr>
      </table>
      <p style="margin:16px 0 0;font-size:13px;line-height:1.6;color:#6b6b6b;">
        Por tu seguridad, esta contraseña es válida por 48 horas y deberás cambiarla la primera vez que inicies sesión.
      </p>
      ${renderButton(options.loginUrl, 'Ingresar a CoachNexus')}
      ${renderFallbackLink(options.loginUrl)}
      ${
        options.guideUrl
          ? `<p style="margin:16px 0 0;font-size:13px;line-height:1.6;color:#6b6b6b;">Además, preparamos una <a href="${escapeHtml(options.guideUrl)}" style="color:#1d6a49;">guía rápida con capturas de la plataforma</a> para que sepas qué esperar en cada sección.</p>`
          : ''
      }
    `;

    const text = [
      saludo,
      '',
      intro,
      '',
      `Usuario: ${options.to}`,
      `Contraseña temporal: ${options.temporaryPassword}`,
      '',
      'Esta contraseña es válida por 48 horas y deberás cambiarla la primera vez que inicies sesión.',
      '',
      `Ingresa aquí: ${options.loginUrl}`,
      ...(options.guideUrl
        ? ['', `Guía rápida con capturas de la plataforma: ${options.guideUrl}`]
        : []),
      '',
      'Este es un mensaje automático enviado desde una casilla no-reply — por favor no respondas a este correo.',
    ].join('\n');

    await this.send({
      to: options.to,
      subject,
      html: renderEmailLayout(body),
      text,
    });
  }

  async sendReagendamientoSolicitado(options: {
    to: string;
    nombreCoachee: string;
    fechaHoraSesion: string;
    motivo?: string | null;
    verUrl: string;
  }): Promise<void> {
    const subject = 'Nueva solicitud de reagendamiento';
    const nombreCoachee = escapeHtml(options.nombreCoachee);
    const fecha = formatFechaHora(options.fechaHoraSesion);
    const intro = `${nombreCoachee} solicitó reagendar su sesión del ${fecha}.`;
    const motivoBox = options.motivo
      ? renderInfoBox('Motivo', escapeHtml(options.motivo))
      : '';

    const body = `
      <h1 style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-weight:500;font-size:24px;color:#121212;">Nueva solicitud de reagendamiento</h1>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;">${intro}</p>
      ${motivoBox}
      ${renderButton(options.verUrl, 'Ver en CoachNexus')}
      ${renderFallbackLink(options.verUrl)}
    `;

    const text = [
      'Nueva solicitud de reagendamiento',
      '',
      `${options.nombreCoachee} solicitó reagendar su sesión del ${fecha}.`,
      ...(options.motivo ? ['', `Motivo: ${options.motivo}`] : []),
      '',
      `Ver en CoachNexus: ${options.verUrl}`,
      '',
      'Este es un mensaje automático enviado desde una casilla no-reply — por favor no respondas a este correo.',
    ].join('\n');

    await this.send({
      to: options.to,
      subject,
      html: renderEmailLayout(body),
      text,
    });
  }

  async sendReagendamientoResuelto(options: {
    to: string;
    fechaHoraSesion: string;
    nuevaFechaHora?: string | null;
    respuestaCoach?: string | null;
    verUrl: string;
  }): Promise<void> {
    const subject = 'Tu reagendamiento fue resuelto';
    const fechaOriginal = formatFechaHora(options.fechaHoraSesion);
    const nuevaFecha = options.nuevaFechaHora
      ? formatFechaHora(options.nuevaFechaHora)
      : null;
    const intro = nuevaFecha
      ? `Tu coach respondió tu solicitud de reagendamiento. La sesión del ${fechaOriginal} ahora quedó agendada para el ${nuevaFecha}.`
      : `Tu coach respondió tu solicitud de reagendamiento sobre la sesión del ${fechaOriginal}.`;
    const respuestaBox = options.respuestaCoach
      ? renderInfoBox('Mensaje de tu coach', escapeHtml(options.respuestaCoach))
      : '';

    const body = `
      <h1 style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-weight:500;font-size:24px;color:#121212;">Tu reagendamiento fue resuelto</h1>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;">${intro}</p>
      ${respuestaBox}
      ${renderButton(options.verUrl, 'Ver mis sesiones')}
      ${renderFallbackLink(options.verUrl)}
    `;

    const text = [
      'Tu reagendamiento fue resuelto',
      '',
      intro,
      ...(options.respuestaCoach
        ? ['', `Mensaje de tu coach: ${options.respuestaCoach}`]
        : []),
      '',
      `Ver mis sesiones: ${options.verUrl}`,
      '',
      'Este es un mensaje automático enviado desde una casilla no-reply — por favor no respondas a este correo.',
    ].join('\n');

    await this.send({
      to: options.to,
      subject,
      html: renderEmailLayout(body),
      text,
    });
  }

  async sendSolicitudSesionCreada(options: {
    to: string;
    nombreCoachee: string;
    fechaHoraPropuesta: string;
    motivo?: string | null;
    verUrl: string;
  }): Promise<void> {
    const subject = 'Nueva solicitud de sesión';
    const nombreCoachee = escapeHtml(options.nombreCoachee);
    const fecha = formatFechaHora(options.fechaHoraPropuesta);
    const intro = `${nombreCoachee} pidió una sesión para el ${fecha}.`;
    const motivoBox = options.motivo
      ? renderInfoBox('Motivo', escapeHtml(options.motivo))
      : '';

    const body = `
      <h1 style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-weight:500;font-size:24px;color:#121212;">Nueva solicitud de sesión</h1>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;">${intro}</p>
      ${motivoBox}
      ${renderButton(options.verUrl, 'Ver en CoachNexus')}
      ${renderFallbackLink(options.verUrl)}
    `;

    const text = [
      'Nueva solicitud de sesión',
      '',
      `${options.nombreCoachee} pidió una sesión para el ${fecha}.`,
      ...(options.motivo ? ['', `Motivo: ${options.motivo}`] : []),
      '',
      `Ver en CoachNexus: ${options.verUrl}`,
      '',
      'Este es un mensaje automático enviado desde una casilla no-reply — por favor no respondas a este correo.',
    ].join('\n');

    await this.send({
      to: options.to,
      subject,
      html: renderEmailLayout(body),
      text,
    });
  }

  async sendSolicitudSesionResuelta(options: {
    to: string;
    fechaHoraPropuesta: string;
    aprobada: boolean;
    respuestaCoach?: string | null;
    verUrl: string;
  }): Promise<void> {
    const subject = options.aprobada
      ? 'Tu sesión fue confirmada'
      : 'Tu solicitud de sesión fue rechazada';
    const fecha = formatFechaHora(options.fechaHoraPropuesta);
    const intro = options.aprobada
      ? `Tu coach confirmó la sesión que pediste para el ${fecha}.`
      : `Tu coach no pudo confirmar la sesión que pediste para el ${fecha}.`;
    const respuestaBox = options.respuestaCoach
      ? renderInfoBox('Mensaje de tu coach', escapeHtml(options.respuestaCoach))
      : '';

    const body = `
      <h1 style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-weight:500;font-size:24px;color:#121212;">${subject}</h1>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;">${intro}</p>
      ${respuestaBox}
      ${renderButton(options.verUrl, 'Ver mis sesiones')}
      ${renderFallbackLink(options.verUrl)}
    `;

    const text = [
      subject,
      '',
      intro,
      ...(options.respuestaCoach
        ? ['', `Mensaje de tu coach: ${options.respuestaCoach}`]
        : []),
      '',
      `Ver mis sesiones: ${options.verUrl}`,
      '',
      'Este es un mensaje automático enviado desde una casilla no-reply — por favor no respondas a este correo.',
    ].join('\n');

    await this.send({
      to: options.to,
      subject,
      html: renderEmailLayout(body),
      text,
    });
  }

  async sendRecordatorioPlan(options: {
    to: string;
    nombreCoachee: string;
    verUrl: string;
  }): Promise<void> {
    const subject = 'Recordatorio: tu plan de desarrollo sigue sin enviarse';
    const nombreCoachee = escapeHtml(options.nombreCoachee);
    const intro = `Hola ${nombreCoachee}, tu coach notó que todavía no envías tu plan de desarrollo. Complétalo cuando puedas para seguir avanzando en tu proceso.`;

    const body = `
      <h1 style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-weight:500;font-size:24px;color:#121212;">Recordatorio de tu plan de desarrollo</h1>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;">${intro}</p>
      ${renderButton(options.verUrl, 'Ir a mi plan de desarrollo')}
      ${renderFallbackLink(options.verUrl)}
    `;

    const text = [
      'Recordatorio de tu plan de desarrollo',
      '',
      `Hola ${options.nombreCoachee}, tu coach notó que todavía no envías tu plan de desarrollo. Complétalo cuando puedas para seguir avanzando en tu proceso.`,
      '',
      `Ir a mi plan de desarrollo: ${options.verUrl}`,
      '',
      'Este es un mensaje automático enviado desde una casilla no-reply — por favor no respondas a este correo.',
    ].join('\n');

    await this.send({
      to: options.to,
      subject,
      html: renderEmailLayout(body),
      text,
    });
  }

  async sendRecordatorioSesion(options: {
    to: string;
    nombreCoachee: string;
    verUrl: string;
  }): Promise<void> {
    const subject = 'Recordatorio: agenda tu próxima sesión';
    const nombreCoachee = escapeHtml(options.nombreCoachee);
    const intro = `Hola ${nombreCoachee}, tu coach notó que todavía no tienes una próxima sesión agendada. Agenda cuando puedas para seguir avanzando en tu proceso.`;

    const body = `
      <h1 style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-weight:500;font-size:24px;color:#121212;">Agenda tu próxima sesión</h1>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;">${intro}</p>
      ${renderButton(options.verUrl, 'Agendar mi próxima sesión')}
      ${renderFallbackLink(options.verUrl)}
    `;

    const text = [
      'Agenda tu próxima sesión',
      '',
      `Hola ${options.nombreCoachee}, tu coach notó que todavía no tienes una próxima sesión agendada. Agenda cuando puedas para seguir avanzando en tu proceso.`,
      '',
      `Agendar mi próxima sesión: ${options.verUrl}`,
      '',
      'Este es un mensaje automático enviado desde una casilla no-reply — por favor no respondas a este correo.',
    ].join('\n');

    await this.send({
      to: options.to,
      subject,
      html: renderEmailLayout(body),
      text,
    });
  }

  async sendRecordatorioSesionProxima(options: {
    to: string;
    nombreCoachee: string;
    cuando: string;
    verUrl: string;
  }): Promise<void> {
    const subject = 'Tu próxima sesión de coaching se acerca';
    const nombreCoachee = escapeHtml(options.nombreCoachee);
    const cuando = escapeHtml(options.cuando);
    const intro = `Hola ${nombreCoachee}, te recordamos que tu próxima sesión es ${cuando}. Si no puedes asistir, solicita un reagendamiento con tiempo desde la plataforma.`;

    const body = `
      <h1 style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-weight:500;font-size:24px;color:#121212;">Tu sesión se acerca</h1>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;">${intro}</p>
      ${renderButton(options.verUrl, 'Ver mi sesión')}
      ${renderFallbackLink(options.verUrl)}
    `;

    const text = [
      'Tu sesión se acerca',
      '',
      `Hola ${options.nombreCoachee}, te recordamos que tu próxima sesión es ${options.cuando}. Si no puedes asistir, solicita un reagendamiento con tiempo desde la plataforma.`,
      '',
      `Ver mi sesión: ${options.verUrl}`,
      '',
      'Este es un mensaje automático enviado desde una casilla no-reply — por favor no respondas a este correo.',
    ].join('\n');

    await this.send({
      to: options.to,
      subject,
      html: renderEmailLayout(body),
      text,
    });
  }

  async sendRecordatorioCompromisos(options: {
    to: string;
    nombreCoachee: string;
    compromisos: string[];
    verUrl: string;
  }): Promise<void> {
    const subject = '¿Cómo vas con tus compromisos?';
    const nombre = escapeHtml(options.nombreCoachee);
    const lista = `<ul style="margin:0 0 16px;padding-left:20px;font-size:15px;line-height:1.6;">${options.compromisos.map((c) => `<li>${escapeHtml(c)}</li>`).join('')}</ul>`;
    const lineas = ['', ...options.compromisos.map((c) => `- ${c}`)];
    const body = `
      <h1 style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-weight:500;font-size:24px;color:#121212;">¿Cómo vas con lo que te propusiste?</h1>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;">Hola ${nombre}, hace unos días anotaste estos compromisos. ¿Cómo van? Si ya lo lograste, márcalo como cumplido; si no, no pasa nada: puedes retomarlo en tu próxima sesión.</p>
      ${lista}
      ${renderButton(options.verUrl, 'Ver mis compromisos')}
      ${renderFallbackLink(options.verUrl)}
    `;
    const text = [
      '¿Cómo vas con lo que te propusiste?',
      '',
      `Hola ${options.nombreCoachee}, hace unos días anotaste estos compromisos. ¿Cómo van? Si ya lo lograste, márcalo como cumplido; si no, no pasa nada: puedes retomarlo en tu próxima sesión.`,
      ...lineas,
      '',
      `Ver mis compromisos: ${options.verUrl}`,
      '',
      'Este es un mensaje automático enviado desde una casilla no-reply — por favor no respondas a este correo.',
    ].join('\n');

    await this.send({
      to: options.to,
      subject,
      html: renderEmailLayout(body),
      text,
    });
  }

  async sendResumenSemanal(options: {
    to: string;
    nombreCoachee: string;
    proximaSesion: string | null;
    compromisosAbiertos: string[];
    verUrl: string;
  }): Promise<void> {
    const subject = 'Tu semana en CoachNexus';
    const nombre = escapeHtml(options.nombreCoachee);
    const proxima = options.proximaSesion
      ? `tu próxima sesión es ${escapeHtml(options.proximaSesion)}.`
      : 'aún no tienes una sesión agendada; puedes pedir una desde la plataforma.';
    const proximaTexto = options.proximaSesion
      ? `tu próxima sesión es ${options.proximaSesion}.`
      : 'aún no tienes una sesión agendada; puedes pedir una desde la plataforma.';
    const abiertos = options.compromisosAbiertos.length
      ? 'Estos son tus compromisos abiertos:'
      : '¡Sin compromisos pendientes! Esta semana puedes anotar cómo te sientes en tu portada.';
    const abiertosTexto = abiertos;
    const lista = options.compromisosAbiertos.length
      ? `<ul style="margin:0 0 16px;padding-left:20px;font-size:15px;line-height:1.6;">${options.compromisosAbiertos.map((c) => `<li>${escapeHtml(c)}</li>`).join('')}</ul>`
      : '';
    const lineas = options.compromisosAbiertos.length
      ? ['', ...options.compromisosAbiertos.map((c) => `- ${c}`)]
      : [];
    const body = `
      <h1 style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-weight:500;font-size:24px;color:#121212;">Tu semana de coaching</h1>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;">Hola ${nombre}, ${proxima} ${abiertos}</p>
      ${lista}
      ${renderButton(options.verUrl, 'Abrir mi portada')}
      ${renderFallbackLink(options.verUrl)}
    `;
    const text = [
      'Tu semana de coaching',
      '',
      `Hola ${options.nombreCoachee}, ${proximaTexto} ${abiertosTexto}`,
      ...lineas,
      '',
      `Abrir mi portada: ${options.verUrl}`,
      '',
      'Este es un mensaje automático enviado desde una casilla no-reply — por favor no respondas a este correo.',
    ].join('\n');

    await this.send({
      to: options.to,
      subject,
      html: renderEmailLayout(body),
      text,
    });
  }

  async sendRecordatorioLogro(options: {
    to: string;
    nombreCoachee: string;
    verUrl: string;
  }): Promise<void> {
    const subject = 'Recordatorio: registra tu progreso';
    const nombreCoachee = escapeHtml(options.nombreCoachee);
    const intro = `Hola ${nombreCoachee}, tu coach notó que no has registrado avances recientes. Cuéntale cómo vas para que pueda acompañarte mejor.`;

    const body = `
      <h1 style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-weight:500;font-size:24px;color:#121212;">Registra tu progreso</h1>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;">${intro}</p>
      ${renderButton(options.verUrl, 'Registrar mi progreso')}
      ${renderFallbackLink(options.verUrl)}
    `;

    const text = [
      'Registra tu progreso',
      '',
      `Hola ${options.nombreCoachee}, tu coach notó que no has registrado avances recientes. Cuéntale cómo vas para que pueda acompañarte mejor.`,
      '',
      `Registrar mi progreso: ${options.verUrl}`,
      '',
      'Este es un mensaje automático enviado desde una casilla no-reply — por favor no respondas a este correo.',
    ].join('\n');

    await this.send({
      to: options.to,
      subject,
      html: renderEmailLayout(body),
      text,
    });
  }

  async sendSolicitudConsentimiento(options: {
    to: string;
    nombreCoachee: string;
    verUrl: string;
  }): Promise<void> {
    const subject = 'Necesitamos tu consentimiento informado';
    const nombreCoachee = escapeHtml(options.nombreCoachee);
    const intro = `Hola ${nombreCoachee}, tu coach te pide confirmar tu consentimiento informado para participar del proceso de coaching y el uso de tus datos personales en la plataforma. Revisa el detalle y responde cuando quieras — solo tú puedes hacerlo.`;

    const body = `
      <h1 style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-weight:500;font-size:24px;color:#121212;">Confirma tu consentimiento informado</h1>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;">${intro}</p>
      ${renderButton(options.verUrl, 'Revisar y responder')}
      ${renderFallbackLink(options.verUrl)}
    `;

    const text = [
      'Confirma tu consentimiento informado',
      '',
      `Hola ${options.nombreCoachee}, tu coach te pide confirmar tu consentimiento informado para participar del proceso de coaching y el uso de tus datos personales en la plataforma. Revisa el detalle y responde cuando quieras — solo tú puedes hacerlo.`,
      '',
      `Revisar y responder: ${options.verUrl}`,
      '',
      'Este es un mensaje automático enviado desde una casilla no-reply — por favor no respondas a este correo.',
    ].join('\n');

    await this.send({
      to: options.to,
      subject,
      html: renderEmailLayout(body),
      text,
    });
  }

  async sendPasswordReset(options: {
    to: string;
    nombre?: string | null;
    resetUrl: string;
  }): Promise<void> {
    const nombre = options.nombre ? escapeHtml(options.nombre) : null;
    const saludo = nombre ? `Hola, ${nombre}.` : 'Hola.';
    const intro =
      'Recibimos una solicitud para restablecer tu contraseña de CoachNexus. Si fuiste tú, elige una nueva contraseña con el siguiente botón.';
    const subject = 'Restablece tu contraseña — CoachNexus';

    const body = `
      <h1 style="margin:0 0 16px;font-family:Georgia,'Times New Roman',serif;font-weight:500;font-size:24px;color:#121212;">Restablece tu contraseña</h1>
      <p style="margin:0 0 16px;font-size:15px;line-height:1.6;">${saludo} ${intro}</p>
      ${renderButton(options.resetUrl, 'Elegir nueva contraseña')}
      ${renderFallbackLink(options.resetUrl)}
      <p style="margin:16px 0 0;font-size:13px;line-height:1.6;color:#6b6b6b;">
        Este enlace es válido por 60 minutos y solo se puede usar una vez. Si no pediste este
        cambio, ignora este correo — tu contraseña actual sigue funcionando.
      </p>
    `;

    const text = [
      'Restablece tu contraseña',
      '',
      `${saludo} ${intro}`,
      '',
      `Elegir nueva contraseña: ${options.resetUrl}`,
      '',
      'Este enlace es válido por 60 minutos y solo se puede usar una vez. Si no pediste este cambio, ignora este correo — tu contraseña actual sigue funcionando.',
      '',
      'Este es un mensaje automático enviado desde una casilla no-reply — por favor no respondas a este correo.',
    ].join('\n');

    await this.send({
      to: options.to,
      subject,
      html: renderEmailLayout(body),
      text,
    });
  }

  private async send(options: {
    to: string;
    subject: string;
    html: string;
    text: string;
  }): Promise<void> {
    if (!this.transporter) return;
    try {
      await this.transporter.sendMail({
        from: this.from,
        to: options.to,
        subject: options.subject,
        html: options.html,
        text: options.text,
        attachments: [
          {
            filename: 'coachnexus-logo.jpg',
            content: COACHNEXUS_LOGO_BASE64,
            encoding: 'base64',
            cid: LOGO_CID,
          },
        ],
      });
      this.logger.log(`Correo enviado a ${options.to}`);
    } catch (err) {
      this.logger.error(
        `No se pudo enviar el correo a ${options.to}`,
        err instanceof Error ? err.stack : err,
      );
    }
  }
}
