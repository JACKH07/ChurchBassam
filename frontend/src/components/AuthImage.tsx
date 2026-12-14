import { useEffect, useState, type ImgHTMLAttributes } from "react";
import api from "@/api/client";

/**
 * Affiche une photo stockée côté serveur (/uploads/...) : elle est protégée par
 * l'authentification, donc chargée via l'API (en-tête Bearer) puis affichée en blob.
 * Les URL blob:/data:/http(s) sont affichées telles quelles.
 */
export function AuthImage({ src, ...props }: ImgHTMLAttributes<HTMLImageElement> & { src: string }) {
  const isProtected = src.startsWith("/uploads/");
  const [objectUrl, setObjectUrl] = useState<string | null>(null);

  useEffect(() => {
    if (!isProtected) return;
    let revoked = false;
    let url: string | null = null;
    api
      .get<Blob>(src, { responseType: "blob" })
      .then(({ data }) => {
        if (revoked) return;
        url = URL.createObjectURL(data);
        setObjectUrl(url);
      })
      .catch(() => setObjectUrl(null));
    return () => {
      revoked = true;
      if (url) URL.revokeObjectURL(url);
    };
  }, [src, isProtected]);

  const finalSrc = isProtected ? objectUrl : src;
  if (!finalSrc) {
    return <div className={`${props.className ?? ""} bg-muted`} aria-hidden />;
  }
  return <img src={finalSrc} {...props} />;
}
