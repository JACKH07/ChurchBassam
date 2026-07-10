/** URLs publiques (injectées au build via config.env*). */
export const APP_URL =
  (import.meta.env.VITE_APP_URL as string | undefined)?.replace(/\/$/, "") || "";

export const INSCRIPTION_PATH =
  (import.meta.env.VITE_INSCRIPTION_PATH as string | undefined) ||
  "/rejoindre/cma-grand-bassam";

export const INSCRIPTION_URL =
  (import.meta.env.VITE_INSCRIPTION_URL as string | undefined) ||
  (APP_URL ? `${APP_URL}${INSCRIPTION_PATH}` : INSCRIPTION_PATH);

export const QR_INSCRIPTION_ASSET = "/assets/qr-inscription.png";
