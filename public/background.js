
let timerWindowId = null;

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.action === "startTimer") {
    const { duration, mode, allowedUrl } = message;

    // Save to local storage (for history in popup)
    chrome.storage.local.get(["timerData"], (result) => {
      const timerData = result.timerData || [];
      timerData.push({
        duration,
        timeSet: new Date().toLocaleString(),
        mode,
        allowedUrl
      });
      chrome.storage.local.set({ timerData });
    });

    const endTime = Date.now() + duration * 1000;

    chrome.storage.local.set({
      timerActive: true,
      timerDuration: duration,
      timerEndTime: endTime,
      timerMode: mode,
      allowedUrl,
      hasExtended: false
    });
    if (timerWindowId) {
      chrome.windows.remove(timerWindowId); // close 
    }

    chrome.windows.create({
      url: chrome.runtime.getURL("timer.html"),
      type: "popup",
      width: 420,
      height: 680,
      focused: true,
      top: 100,
      left: 100
    }, (window) => {
      timerWindowId = window.id;
    });

    chrome.alarms.create("timerEnd", { when: endTime });

    sendResponse({ success: true });
    return true;
  }

  if (message.action === "extendTimer") {
    chrome.storage.local.set({ hasExtended: true });
    const extraEndTime = Date.now() + message.extraSeconds * 1000;
    chrome.storage.local.set({ timerEndTime: extraEndTime });
    chrome.alarms.create("timerEnd", { when: extraEndTime });
    sendResponse({ success: true });
    return true;
  }
});



// Block/notify on out of focus sites 
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (!changeInfo.url) return;

  chrome.storage.local.get(["timerActive", "allowedUrl", "timerMode"], (res) => {
    if (!res.timerActive || !res.allowedUrl) return;

    if (!tab.url.startsWith(res.allowedUrl)) {
      if (res.timerMode === "hard") {
        chrome.tabs.remove(tabId);
        chrome.notifications.create({
          type: "basic",
          iconUrl: "/icon128.png",
          title: "Blocked",
          message: `Only ${res.allowedUrl} allowed in hard mode.`,
          silent: false
        });
      } else {
        chrome.notifications.create({
          type: "basic",
          iconUrl: "/icon128.png",
          title: "Warning",
          message: `Stick to ${res.allowedUrl} or take a break!`,
          silent: false
        });
      }
    }
  });
});