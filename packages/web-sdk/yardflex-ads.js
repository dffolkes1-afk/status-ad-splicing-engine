(function () {
  const script = document.currentScript;
  if (!script) return;
  const endpoint = (script.dataset.endpoint || "").replace(/\/$/, "");
  const placementKey = script.dataset.placement;
  if (!endpoint || !placementKey) {
    console.warn("[YardFlex Ads] Missing data-endpoint or data-placement.");
    return;
  }
  const target = script.dataset.target ? document.querySelector(script.dataset.target) : script.parentElement;
  if (!target) return;
  let loaded = false;

  async function load() {
    if (loaded) return;
    const consent = script.dataset.consent === "granted" ||
      window.__YARDFLEX_AD_CONSENT__ === "granted";
    if (!consent) {
      window.addEventListener("yardflex:ad-consent", function (event) {
        if (event.detail && event.detail.status === "granted") load();
      }, { once: true });
      return;
    }
    loaded = true;
    try {
      const response = await fetch(endpoint + "/v1/placement?key=" + encodeURIComponent(placementKey), {
        method: "GET",
        credentials: "omit",
        headers: { "Accept": "application/json" }
      });
      if (!response.ok) throw new Error("Placement is not active (" + response.status + ")");
      const result = await response.json();
      const placement = result.placement;
      if (!result.available || !placement) return;
      window.dispatchEvent(new CustomEvent("yardflex:ad-config", { detail: placement }));

      if (placement.provider !== "google-adsense") {
        window.dispatchEvent(new CustomEvent("yardflex:ad-provider-required", { detail: placement }));
        return;
      }
      const client = placement.configuration && placement.configuration.publisher_client_id;
      const slot = placement.provider_ad_unit_id;
      if (!client || !slot) {
        window.dispatchEvent(new CustomEvent("yardflex:ad-not-ready", { detail: { reason: "publisher_or_slot_missing" } }));
        return;
      }
      const src = "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=" + encodeURIComponent(client);
      if (!document.querySelector('script[src^="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js"]')) {
        const loader = document.createElement("script");
        loader.async = true;
        loader.crossOrigin = "anonymous";
        loader.src = src;
        document.head.appendChild(loader);
      }
      const ad = document.createElement("ins");
      ad.className = "adsbygoogle";
      ad.style.display = "block";
      ad.dataset.adClient = client;
      ad.dataset.adSlot = slot;
      ad.dataset.adFormat = "auto";
      ad.dataset.fullWidthResponsive = "true";
      target.appendChild(ad);
      (window.adsbygoogle = window.adsbygoogle || []).push({});
    } catch (error) {
      loaded = false;
      window.dispatchEvent(new CustomEvent("yardflex:ad-error", { detail: { message: String(error) } }));
      console.error("[YardFlex Ads]", error);
    }
  }

  load();
})();