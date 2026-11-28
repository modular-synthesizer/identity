import { html, type SafeHtml } from '@nestjs/mail';

export interface MailLayoutContent {
  /** The document title, usually the mail subject. */
  title: string;
  /** The line mail clients show next to the subject in the inbox. */
  preheader: string;
  body: SafeHtml;
}

/** Footer of every mail, in its HTML and text versions. */
export const MAIL_FOOTER =
  'Message automatique envoyé par Synple : merci de ne pas y répondre.';

const FONT =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif";

/**
 * The frame shared by every mail. Mail clients ignore stylesheets and most of CSS layout,
 * so it uses the usual table layout and inline styles, and stays readable without images.
 */
export const mailLayout = ({
  title,
  preheader,
  body,
}: MailLayoutContent): SafeHtml =>
  html`<!doctype html>
    <html lang="fr">
      <head>
        <meta charset="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>${title}</title>
      </head>
      <body style="margin: 0; padding: 0; background-color: #f4f4f5">
        <div style="display: none; max-height: 0; overflow: hidden">
          ${preheader}
        </div>
        <table
          role="presentation"
          width="100%"
          cellpadding="0"
          cellspacing="0"
          style="background-color: #f4f4f5"
        >
          <tr>
            <td align="center" style="padding: 32px 16px">
              <table
                role="presentation"
                width="100%"
                cellpadding="0"
                cellspacing="0"
                style="max-width: 560px; background-color: #ffffff; border-radius: 8px"
              >
                <tr>
                  <td
                    style="padding: 32px; font-family: ${FONT}; font-size: 16px; line-height: 1.5; color: #18181b"
                  >
                    <p
                      style="margin: 0 0 24px; font-size: 20px; font-weight: bold"
                    >
                      Synple
                    </p>
                    ${body}
                  </td>
                </tr>
              </table>
              <p
                style="margin: 16px 0 0; font-family: ${FONT}; font-size: 12px; color: #71717a"
              >
                ${MAIL_FOOTER}
              </p>
            </td>
          </tr>
        </table>
      </body>
    </html>`;

/** A code to copy, set apart from the text: large, monospaced, spaced out. */
export const mailCode = (code: string): SafeHtml =>
  html`<p
    style="margin: 24px 0; padding: 16px; background-color: #f4f4f5; border-radius: 6px; text-align: center; font-family: 'SFMono-Regular', Consolas, monospace; font-size: 28px; font-weight: bold; letter-spacing: 4px"
  >
    ${code}
  </p>`;
