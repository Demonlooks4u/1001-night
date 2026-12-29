(() => {
  "use strict";
  const button = document.getElementById("installApp");
  const dialog = document.getElementById("installDialog");
  const info = document.getElementById("installNote");
  const status = document.getElementById("offlineStatus");
  let promptEvent = null;
  const standalone = () =>
    window.matchMedia("(display-mode: standalone)").matches ||
    navigator.standalone === true;
  const updateInstallButton = () => {
    button.hidden = standalone();
  };
  updateInstallButton();
  window
    .matchMedia("(display-mode: standalone)")
    .addEventListener?.("change", updateInstallButton);
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    promptEvent = event;
    updateInstallButton();
  });
  window.addEventListener("appinstalled", () => {
    promptEvent = null;
    button.hidden = true;
  });
  button.addEventListener("click", async () => {
    if (promptEvent) {
      const current = promptEvent;
      promptEvent = null;
      try {
        await current.prompt();
        const choice = await current.userChoice;
        if (choice?.outcome === "accepted") {
          button.hidden = true;
          return;
        }
      } catch (_) {
        /* use manual instructions */
      }
    }
    info.textContent =
      window.isSecureContext && location.protocol !== "file:"
        ? "Добавьте игру на главный экран, чтобы запускать ее как отдельное приложение."
        : "Для установки сначала разместите комплект файлов на HTTPS-хостинге.";
    if (!dialog.open) dialog.showModal();
  });
  document
    .getElementById("closeInstall")
    .addEventListener("click", () => dialog.close());
  function showStatus(text) {
    status.hidden = false;
    status.textContent = text;
  }
  async function register() {
    if (
      !("serviceWorker" in navigator) ||
      !window.isSecureContext ||
      location.protocol === "file:"
    )
      return;
    showStatus("Подготовка офлайн-режима…");
    try {
      await navigator.serviceWorker.register("./sw.js", {
        scope: "./",
        updateViaCache: "none",
      });
      const registration = await Promise.race([
        navigator.serviceWorker.ready,
        new Promise((_, reject) =>
          setTimeout(() => reject(Error("Cache preparation timeout")), 15000),
        ),
      ]);
      if ("caches" in window) {
        const scope = registration.scope;
        const names = (await caches.keys()).filter((name) =>
          name.startsWith("1001-night:" + scope + ":"),
        );
        const matches = await Promise.all(
          names.map(
            async (name) =>
              await (
                await caches.open(name)
              ).match(new URL("index.html", scope).href),
          ),
        );
        if (!matches.some(Boolean)) throw Error("Нет сохраненной игры");
      }
      showStatus("Офлайн-режим готов");
    } catch (error) {
      showStatus(
        "Офлайн-режим не подготовлен. Откройте игру с интернетом еще раз.",
      );
      console.warn("PWA setup:", error);
    }
  }
  register();
})();
if ("serviceWorker" in navigator) {
  let controlled = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (controlled) {
      const note = document.getElementById("offlineStatus");
      note.hidden = false;
      note.textContent =
        "Обновление готово. Закройте и откройте игру после хода.";
    }
    controlled = true;
  });
}
