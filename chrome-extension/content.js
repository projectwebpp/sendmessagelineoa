(() => {
  if (window.__lineOaHelperInstalled) return;
  window.__lineOaHelperInstalled = true;

  const isVisible = (el) => {
    const style = getComputedStyle(el);
    const rect = el.getBoundingClientRect();
    return style.display !== "none" && style.visibility !== "hidden" &&
      rect.width > 0 && rect.height > 0;
  };

  const describe = (el) => ({
    tag: el.tagName.toLowerCase(),
    role: el.getAttribute("role") || "",
    ariaLabel: el.getAttribute("aria-label") || "",
    placeholder: el.getAttribute("placeholder") || "",
    title: el.getAttribute("title") || "",
    text: (el.innerText || el.value || "").trim().slice(0, 100),
    type: el.getAttribute("type") || "",
    contenteditable: el.getAttribute("contenteditable") || "",
    selectorHint: el.id ? "#" + el.id : (el.getAttribute("data-testid") ? '[data-testid="' + el.getAttribute("data-testid") + '"]' : el.tagName.toLowerCase())
  });

  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message?.type !== "LINE_OA_INSPECT") return;
    try {
      const candidates = [...document.querySelectorAll(
        'input,textarea,button,[role="button"],[contenteditable="true"],[role="textbox"],[data-testid]'
      )].filter(isVisible).slice(0, 160);
      const report = {
        url: location.href,
        title: document.title,
        pageText: (document.body?.innerText || "").slice(0, 5000),
        controls: candidates.map(describe)
      };
      sendResponse({ ok: true, report });
    } catch (error) {
      sendResponse({ ok: false, error: String(error) });
    }
    return true;
  });
})();
