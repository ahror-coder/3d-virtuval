"use client";

import { useEffect, useState } from "react";

const STORE_SCRIPTS = [
  "https://cdn.tailwindcss.com/3.4.17",
  "https://cdnjs.cloudflare.com/ajax/libs/three.js/r128/three.min.js",
  "https://unpkg.com/lucide@0.460.0/dist/umd/lucide.min.js",
];

function loadScript(src: string) {
  return new Promise<void>((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      `script[data-store-script="${src}"]`,
    );

    if (existing) {
      resolve();
      return;
    }

    const script = document.createElement("script");
    script.src = src;
    script.dataset.storeScript = src;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error(`Skript yuklanmadi: ${src}`));
    document.head.appendChild(script);
  });
}

export default function Page() {
  const [markup, setMarkup] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    let disposed = false;
    let inlineScript: HTMLScriptElement | null = null;
    const addedStyles: HTMLStyleElement[] = [];

    async function initializeStore() {
      try {
        const response = await fetch("/store.html", {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error("Do'kon sahifasi yuklanmadi");
        }

        const html = await response.text();
        if (disposed) return;

        const parsed = new DOMParser().parseFromString(html, "text/html");
        setMarkup(parsed.body.innerHTML);

        parsed.head.querySelectorAll("style").forEach((sourceStyle) => {
          const style = document.createElement("style");
          style.dataset.storeStyle = "true";
          style.textContent = sourceStyle.textContent;
          document.head.appendChild(style);
          addedStyles.push(style);
        });

        for (const src of STORE_SCRIPTS) {
          await loadScript(src);
        }

        await new Promise<void>((resolve) =>
          requestAnimationFrame(() => resolve()),
        );

        const scriptText = parsed.querySelector("body script:not([src])")?.textContent;
        if (!scriptText) return;

        inlineScript = document.createElement("script");
        inlineScript.dataset.storeInlineScript = "true";
        inlineScript.textContent = scriptText
          .replace(
            "window.addEventListener('load', () => {",
            "(() => {",
          )
          .replace(
            "      if (animId) cancelAnimationFrame(animId);\n      animate();\n    });",
            "      if (animId) cancelAnimationFrame(animId);\n      animate();\n    })();",
          );
        document.body.appendChild(inlineScript);
      } catch (error) {
        if (!controller.signal.aborted) {
          console.error(error);
        }
      }
    }

    void initializeStore();

    return () => {
      disposed = true;
      controller.abort();
      inlineScript?.remove();
      addedStyles.forEach((style) => style.remove());
      document
        .querySelectorAll<HTMLScriptElement>("script[data-store-script]")
        .forEach((script) => script.remove());
    };
  }, []);

  return (
    <main
      className="fixed inset-0 h-full w-full overflow-hidden"
      dangerouslySetInnerHTML={{ __html: markup }}
    />
  );
}
